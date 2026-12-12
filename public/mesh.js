// Compact rigid transforms and indexed meshes shared by the landscape and both rigs.
(() => {
  'use strict'
  const {sin,cos,PI,hypot}=Math, TAU=2*PI
  const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]]
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
  const mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k]
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
  const unit=a=>mul(a,1/(hypot(...a)||1))
  const rgb=c=>typeof c==='number'?[(c>>16&255)/255,(c>>8&255)/255,(c&255)/255]:c
  const tint=(c,k)=>mul(rgb(c),k)
  const I=[1,0,0,0,0,1,0,0,0,0,1,0]
  // Row-major affine 3 x 4 transform. Rotation order is yaw, pitch, roll.
  function pose(x=0,y=0,z=0,yaw=0,pitch=0,roll=0) {
    const s=sin(yaw),c=cos(yaw),t=sin(pitch),u=cos(pitch),v=sin(roll),w=cos(roll)
    return [c*w+s*t*v,s*t*w-c*v,s*u,x, u*v,u*w,-t,y, c*t*v-s*w,c*t*w+s*v,c*u,z]
  }
  function compose(a,b) {
    const out=[]
    for (let i=0;i<12;i+=4) for (let j=0;j<4;j++)
      out.push(a[i]*b[j]+a[i+1]*b[4+j]+a[i+2]*b[8+j]+(j===3?a[i+3]:0))
    return out
  }
  const transform=(m,[x,y,z],w=1)=>[
    m[0]*x+m[1]*y+m[2]*z+m[3]*w,
    m[4]*x+m[5]*y+m[6]*z+m[7]*w,
    m[8]*x+m[9]*y+m[10]*z+m[11]*w
  ]
  class Mesh {
    constructor(kind=0) {
      this.kind=kind
      this.vertices=[]
      this.indices=[]
      this.frame=I
    }
    seal() {
      this.vertices=new Float32Array(this.vertices)
      this.indices=new Uint32Array(this.indices)
      return this
    }
    at(matrix,build) {
      const previous=this.frame
      this.frame=compose(previous,matrix)
      build(this)
      this.frame=previous
    }
    vertex(p,n,col,k=this.kind,u=0,v=0) {
      if (this.frame!==I) {
        p=transform(this.frame,p)
        n=transform(this.frame,n,0)
      }
      const c=rgb(col)
      this.vertices.push(p[0],p[1],p[2],n[0],n[1],n[2],c[0],c[1],c[2],k,u,v)
      return this.vertices.length/12-1
    }
    quad(a,b,c,d) { this.indices.push(a,b,c,a,c,d) }
    strip(id,steps) {
      for (let j=id;j<id+steps;j++) this.quad(j,j+1,j+2+steps,j+1+steps)
    }
    // Rings are [height, width radius, depth radius, forward offset].
    lathe(center,rings,color,n=20,kind=this.kind,grooves=0) {
      let prev
      for (let i=0;i<rings.length;i++) {
        const [h,rx,rz=rx,front=0]=rings[i]
        const lo=rings[Math.max(0,i-1)],hi=rings[Math.min(i+1,rings.length-1)]
        const dy=hi[0]-lo[0]
        const start=this.vertices.length/12
        for (let j=0;j<=n;j++) {
          const a=TAU*j/n,s=sin(a),c=cos(a)
          const wave=1+grooves*(.6*sin(5*a+h*.4)+.4*sin(9*a-h))
          const normal=unit([dy*s,-(hi[1]-lo[1])*s*s-((hi[2]??hi[1])-(lo[2]??lo[1]))*c*c-((hi[3]||0)-(lo[3]||0))*c,
            dy*c*(rx+.002)/(rz+.002)])
          this.vertex([center[0]+rx*s*wave,center[1]+h,center[2]+rz*c*wave+front],normal,color,kind,j/n,h)
        }
        if (i) this.strip(prev,n)
        prev=start
      }
    }
    oval(center,radii,color,n=16,k=this.kind) {
      const [x,y,z]=radii,rings=[],count=Math.max(5,Math.ceil(n*.66))
      for (let j=0;j<=count;j++) {
        const a=PI*(j/count-.5)
        rings.push([sin(a)*y,x*cos(a),z*cos(a)])
      }
      this.lathe(center,rings,color,n,k)
    }
    tube(points,radii,col,n=8,kind=this.kind) {
      const varying=Array.isArray(radii)
      let prev,right,arc=0
      for (let i=0;i<points.length;i++) {
        const radius=varying?radii[i]:radii
        const axis=unit(sub(points[Math.min(points.length-1,i+1)],points[Math.max(i-1,0)]))
        if (!right) right=Math.abs(axis[1])<.83?[0,1,0]:[1,0,0]
        const front=unit(cross(right,axis))
        right=unit(cross(axis,front))
        if (i) arc+=hypot(...sub(points[i],points[i-1]))
        const start=this.vertices.length/12
        for (let j=0;j<=n;j++) {
          const d=add(mul(right,sin(j*TAU/n)),mul(front,cos(j*TAU/n)))
          this.vertex(add(points[i],mul(d,radius)),d,col,kind,j/n,arc)
        }
        if (i) this.strip(prev,n)
        prev=start
      }
    }
    box([x,y,z],[w,h,d],c,k=this.kind) {
      const axes=[[w/2,0,0],[0,h/2,0],[0,0,d/2]]
      for (let i=0;i<3;i++) for (const sign of [-1,1]) {
        const n=mul(axes[i],sign), a=axes[(i+1)%3], b=mul(axes[(i+2)%3],sign)
        const p=add([x,y,z],n)
        const j=this.vertices.length/12
        for (const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
          this.vertex(add(p,add(mul(a,u),mul(b,v))),unit(n),c,k,(u+1)*.5,(v+1)*.5)
        }
        this.quad(j,j+1,j+2,j+3)
      }
    }
    // Convex leaf or petal with a folded midrib.
    leaf(base,tip,wide,color,k=this.kind) {
      const along=sub(tip,base), normal=unit(cross(wide,along))
      const mid=add(base,mul(along,.46))
      const id=this.vertex(base,normal,tint(color,.75),k)
      this.vertex(add(mid,wide),normal,color,k)
      this.vertex(tip,normal,tint(color,1.14),k)
      this.vertex(sub(mid,wide),normal,color,k)
      this.vertex(add(mid,mul(normal,hypot(...wide)*.32)),normal,tint(color,1.08),k)
      for (let j=0;j<4;j++) this.indices.push(id+j,id+(j+1)%4,id+4)
    }
  }
  const api={Mesh,I,pose,compose,transform,add,sub,mul,tint,rgb,unit,cross,TAU}
  if (typeof module!=='undefined') module.exports=api
  else window.Form=api
})()
