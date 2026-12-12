// The trail is streamed in 16 m sections. Every placement comes from a
// section-specific Web3 seed, so turning around restores exactly the same grove.
(() => {
  'use strict'
  const {Mesh,TAU,pose,add,mul,tint,unit}=typeof require==='function'?require('./mesh.js'):window.Form
  const {groveRandom,centre,elevation,crossing,width,clamp,bridgeY,mix}=
    typeof require==='function'?require('./core.js'):window.Grove
  const {sin,cos,abs}=Math
  const sat=v=>clamp(v,0,1)
  const stream=z=>-7.62-.57*sin(z*.47)
  const sides=[-1,1]
  function soil(x,z) {
    const dx=x-centre(z),a=abs(dx),b=abs(crossing(z))
    const side=sat((a-3.55)*.45)
    const bank=Math.min(sat((abs(dx-stream(z))-2.56)*1.63),sat((b-5.22)/.78))
    const terrain=elevation(centre(z)+clamp(dx,-4,4),z)
    const hills=(.85+.49*sin(.24*z+.63*dx)+.31*sin(z-.52*dx))*side*sat((dx+5.6)*.9)
    const ridge=Math.max(0,a-10)*(.17+.077*sin(.26*z+.1*dx))
    return mix(-1.48,terrain+hills+ridge,bank)
  }
  function ground(m,from) {
    const across=[-50,-38,-31,-26,-22,-19,-16,-14,-13,-12,-11.5]
    for (let i=-45;i<=36;i++) across.push(i*.25)
    across.push(10,11,12,14,16,19,22,26,31,38,50)
    const n=across.length
    for (let i=0;i<=48;i++) {
      const z=from+i/3,start=m.vertices.length/12
      for (const dx of across) {
        const x=centre(z)+dx,y=soil(x,z)
        const normal=unit([soil(x-.13,z)-soil(x+.13,z),.26,soil(x,z-.13)-soil(x,z+.13)])
        m.vertex([x,y,z],normal,0xffffff,1,abs(dx)-width(z),dx)
      }
      if(i) m.strip(start-n,n-1)
    }
    for(let i=0;i<8;i++) {
      const z=from+2*i
      const channel=abs(crossing(z+1))<7
      const left=channel?-48:Math.floor(centre(z)+stream(z)-5)
      const right=channel?48:left+11
      for (let a=left;a<right;a+=2) {
        const id=m.vertices.length/12
        for(const [x,b] of [[a,z],[a+2,z],[a+2,z+2],[a,z+2]])
          m.vertex([x,-.32,b],[0,1,0],0xffffff,9)
        m.quad(id,id+1,id+2,id+3)
      }
    }
  }

  // A curved, wind-responsive foliage surface. The ends fold into depth.
  function spray(m,root,w,h,yaw,lean,kind,color) {
    const a=[cos(yaw),0,-sin(yaw)],b=[sin(yaw),0,cos(yaw)]
    const id=m.vertices.length/12
    for (let i=0;i<=2;i++) for(let j=-1;j<=1;j++) {
      const p=add(add(root,mul(a,w*.5*j)),mul(b,w*(.12*(1-j*j)+i*.5*lean)))
      p[1]+=h*(i*.5-.07*j*j)
      m.vertex(p,[b[0],.47,b[2]],tint(color,.77+.13*i),kind,.5+.5*j,1-.5*i)
    }
    m.strip(id,2);m.strip(id+3,2)
  }
  function tree(m,x,y,z,r,h,rand,near) {
    const dx=(rand()-.5)*2,dz=rand()-.5, bark=tint(0xa5b6aa,.65+rand()*.4)
    const point=t=>[x+dx*t*t,y+h*t,z+dz*t]
    m.tube([[x,y-.4,z],point(.055),point(.23),point(.44),point(.75),point(1)],
      [1.55*r,r,.82*r,.76*r,.58*r,.08*r],bark,near?14:7,2)
    if (near) for(let i=0;i<6;i++) {
      const a=i*TAU/6+rand()*.4,p=x+sin(a)*r*2.4,q=z+cos(a)*r*2.4
      m.tube([[x,y+r*1.2,z],[mix(x,p,.53),y+.02,mix(z,q,.53)],[p,soil(p,q)-.05,q]],
        [r*.54,r*.42,.04],bark,6,2)
    }
    for(let i=0;i<(near?6:3);i++) {
      const a=i*2.38+z*.72,t=.33+i*.081+rand()*.1
      const len=(.23+rand()*.19)*h
      const mid=add(point(t),[sin(a)*len*.53,.093*h,cos(a)*len*.53])
      const tip=add(point(t),[sin(a)*len,.154*h,cos(a)*len])
      m.tube([point(t-.05),mid,tip],[r*.52,r*.32,.041],bark,6,2)
      const foliage=rand()<.53?4:5
      const span=2.6+len*.64
      for(let j=0;j<(near?3:2);j++) {
        const root=add(tip,[(rand()-.5)*1.2,-.83-rand()*.76,(rand()-.5)*1.2])
        spray(m,root,span,span*(.61+rand()*.36),a+j*1.99,(rand()-.5)*.92,foliage,
          tint(0xf4fff3,.75+rand()*.4))
      }
    }
    for(let i=0;i<3;i++) spray(m,point(.72),h*.75,h*.5,i*2.3,.19,5,0xffffff)
  }
  function lantern(m,x,y,z,s=1) {
    const rings=[[-.13,.34],[.15,.34],[.24,.18],[.61,.14],[.66,.29],[.74,.32],[.78,.21]]
    m.lathe([x,y,z],rings.map(([a,b])=>[a*s,b*s]),0x98a799,8,3)
    m.box([x,y+.94*s,z],[.32*s,.38*s,.32*s],0xffcd69,12)
    for (const a of sides) for (const b of sides)
      m.box([x+.172*s*a,y+.93*s,z+.172*s*b],[.062*s,.4*s,.062*s],0x484942)
    m.lathe([x,y,z],[[1.09,.15],[1.11,.47],[1.19,.42],[1.26,.26],[1.42,.092],[1.45,0]]
      .map(([a,b])=>[a*s,b*s]),0x6b826a,8,3)
    m.oval([x,y+1.47*s,z],[.083*s,.107*s,.083*s],0x546456,8)
  }
  function gate(m,z) {
    const x=centre(z),y=.08,red=0xc8391d,black=0x373339
    for(const s of sides) {
      const X=x+s*2.64
      m.tube([[X,y-.27,z],[X-.11*s,y+4.1,z]],[.211,.158],red,16)
      m.lathe([X,0,z],[[-.22,.28],[.16,.28],[.23,.224],[.62,.222],[.65,.205]],black,14)
      m.lathe([X,0,z],[[.55,.23],[.595,.23]],0xdfa243,14)
      m.box([x+2.53*s,3.95,z],[.52,.17,.56],black)
      lantern(m,X+s*.48,soil(X+s*.48,z-1.98),z-1.98,1.18)
    }
    m.box([x,3.49,z],[6.73,.205,.286],red)
    m.box([x,3.76,z],[.4,.57,.18],red)
    m.box([x,3.825,z-.17],[.37,.58,.133],0xe7b34b)
    m.box([x,3.822,z-.24],[.286,.488,.034],black)
    for(let i=-4;i<=4;i++) {
      const X=x+i*.86,H=.165*(i/4)**4
      m.at(pose(X,4.21+H,z,0,0,.18*(i/4)**3),()=>{
        m.box([0,0,0],[.886,.245,.53],red)
        m.box([0,.181,0],[.89,.134,.668],black)
      })
    }
    const rope=[]
    for(let i=-12;i<=12;i++) {
      const X=x+i*.21,Y=2.98+.35*(i/12)**2
      rope.push([X,Y,z])
      if (i%4===0 && abs(i)<12)
        m.tube([[X,Y,z],[X+.05,Y-.13,z],[X-.05,Y-.144,z],[X,Y-.29,z]],.038,0xfff6d4,4)
    }
    m.tube(rope,.048,0xb88c42,7)
  }
  function bridge(m,z) {
    const board=i=>z-6+i*.3
    for (let i=0;i<40;i++) {
      const a=board(i),b=board(i+1),h=(bridgeY(a)+bridgeY(b))*.5
      m.at(pose(centre(a+.15),h-.102,a+.15,0,-Math.atan2(bridgeY(b)-bridgeY(a),.3)),()=>{
        m.box([0,0,0],[4.8,.2,.315],tint(0xb97b4b,.91+.083*sin(i*15.27)),15)
      })
    }
    for (const s of sides) {
      for(let i=0;i<=40;i+=5) {
        const a=board(i),X=centre(a)+2.23*s,Y=bridgeY(a)
        m.box([X,Y+.38,a],[.182,1.38,.182],0xb72c17)
        m.box([X,Y+1.072,a],[.23,.12,.23],0x433333)
        m.oval([X,Y+1.18,a],[.074,.123,.074],0xdca340,9)
      }
      for(const h of [.18,.52,.95]) {
        const points=Array.from({length:41},(_,i)=>{
          const a=board(i)
          return [centre(a)+2.23*s,bridgeY(a)+h,a]
        })
        m.tube(points,h===.95?.094:.055,0xd94722,8)
      }
    }
  }
  function buildSection(num,utils) {
    const m=new Mesh(),rand=groveRandom(num,utils)
    const start=16*num-8
    ground(m,start)
    if (Math.abs(num-1)%6===0) {
      gate(m,start+1.8)
      bridge(m,start+9)
    }
    for (const s of sides) {
      for (let i=0;i<19;i++) {
        const z=start+rand()*16,dx=s*(i<4?4.65+rand()*1.72:7+rand()*24)
        const x=centre(z)+dx,y=soil(x,z)
        if (y<-.24 || abs(crossing(z))<6.4) continue
        const r=.35+rand()*.63
        const clearing=abs(crossing(z)-15)<7 && abs(dx)<13
        tree(m,x,y,z,r,(8+rand()*7)*(clearing?.55:1),rand,abs(dx)<10)
      }
      // Mossy stones, azaleas and fern beds, set back from the walking lane.
      for(let i=0;i<68;i++) {
        const z=start+rand()*16,dx=s*(width(z)+.24+rand()**1.9*4.85)
        const x=centre(z)+dx,y=soil(x,z)
        if (abs(crossing(z))<6.43) continue
        if (i<15) {
          const r=.19+rand()*.71
          m.lathe([x,y-.13,z],[[-.41,r*.56],[0,r],[r*.41,r*.82],[r*.63,r*.29],[r*.65,0]],
            tint(0xb5c4aa,.8+rand()*.5),8,3,.14)
        } else if (y>-.4) {
          const flowering=i%6===0 && abs(dx)<5.4
          const w=(.46+rand()*.95)*(flowering?1.34:1)
          for(let j=0;j<2;j++)
            spray(m,[x,y-.071,z],w,w*(.65+.3*rand()),j*1.57+rand()*.75,rand()*.34,flowering?7:6,0xffffff)
        }
      }
      for (let i=0;i<340;i++) {
        const z=start+rand()*16,x=centre(z)+s*(width(z)-.28+rand()**1.4*2.57)
        if (abs(crossing(z))<6.28) continue
        const y=soil(x,z)-.018
        const size=.055+rand()*.19,c=tint(rand()>.57?0xafc736:0x67952e,.62+rand()*.5)
        for(let j=0;j<4;j++) {
          const h=size*(.5+rand()),a=rand()*TAU,w=h*.098
          const X=x+.078*sin(a),Z=z+.078*cos(a),n=[sin(a),.6,cos(a)]
          const k=m.vertex([X-w,y,Z],n,tint(c,.54),8)
          m.vertex([X+w,y,Z-w],n,c,8)
          m.vertex([X+h*.47*sin(a),y+h,Z+h*.47*cos(a)],n,tint(c,1.48),8,0,1)
          m.indices.push(k,k+1,k+2)
        }
        if(i%11===0) {
          const color=i%2?0xfffcdd:0xffc847
          for(let j=0;j<5;j++) {
            const a=TAU*j/5
            m.leaf([x,y+size,z],[x+.056*sin(a),y+size+.04,z+.056*cos(a)],
              [.028*cos(a),0,-.028*sin(a)],color)
          }
        }
      }
    }
    // Stone lanterns and the path-side fence on the edge of the stream.
    for(let i=0;i<8;i++) {
      const z=start+2*i,x=centre(z)-4.01
      if(abs(crossing(z))<7.6) continue
      const y=soil(x,z)
      m.tube([[x,y-.21,z],[x,y+.85,z]],.077,0x754728,8)
      m.oval([x,y+.85,z],[.079,.025,.079],0xd0a46a,8)
      if(abs(crossing(z+2))<7.6) continue
      for(const h of [.34,.712]) {
        const end=centre(z+2)-4.01
        m.tube([[x,y+h,z],[end,soil(end,z+2)+h,z+2]],.058,0x96603b,7)
      }
    }
    if(abs(crossing(start+10))>10) {
      const z=start+10,x=centre(z)-3.13
      lantern(m,x,soil(x,z),z)
    }
    // Floating lily pads with tiny lotus blossoms on the stream.
    for(let i=0;i<6;i++) {
      const z=start+1.2+i*2.6+rand()*1.1
      const x=centre(z)+stream(z)+(rand()-.5)*2.1
      const r=.24+rand()*.19
      m.oval([x,-.308,z],[r,.014,r],tint(0x4b8f48,.86+rand()*.24),14,10)
      if(i%2===0) {
        const bloom=i%4===0?0xffc6d9:0xfff9e6
        for(let p=0;p<6;p++) {
          const a=p*TAU/6+rand()*.3
          m.leaf([x,-.295,z],[x+sin(a)*.11,-.235,z+cos(a)*.11],[cos(a)*.042,0,-sin(a)*.042],bloom,10)
        }
        m.oval([x,-.285,z],[.032,.024,.032],0xffd94a,8,10)
      }
    }
    // Scattered Miyazaki acorns & tiny red-capped forest mushrooms on the mossy bank.
    for(let i=0;i<7;i++) {
      const s=i%2?1:-1,z=start+rand()*16,dx=s*(width(z)+.38+rand()*1.45)
      if(abs(crossing(z))<7.2) continue
      const x=centre(z)+dx,y=soil(x,z)
      if(y<-.15) continue
      if(i%3===0) {
        // Tiny forest mushroom pair.
        for(let k=0;k<2;k++) {
          const ox=x+k*.14,oz=z+k*.09,sc=.7+k*.35
          m.tube([[ox,y-.02,oz],[ox,y+.11*sc,oz]],[.028*sc,.022*sc],0xf7eed6,7,10)
          m.lathe([ox,y+.10*sc,oz],[[0,.095*sc],[.045*sc,.082*sc],[.08*sc,.04*sc],[.09*sc,0]],0xd9483b,12,10)
        }
      } else {
        // Little woodland acorn.
        m.oval([x,y+.045,z],[.045,.06,.045],0x9e632f,8,10)
        m.oval([x,y+.085,z],[.052,.032,.052],0x5c3a1e,8,10)
      }
    }
    return m.seal()
  }
  const api={buildSection,soil,stream}
  if (typeof module!=='undefined') module.exports=api
  else window.Landscape=api
})()
