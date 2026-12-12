// Character models based on the two supplied references. Each moving part has
// its own joint in local space. No camera-facing images are used for actors.
(() => {
  'use strict'
  const {Mesh,pose,compose,TAU,sub,unit,cross}=typeof require==='function'?require('./mesh.js'):window.Form
  const {sin,cos,PI}=Math
  const sides=[-1,1],ink=0x33231f,white=0xfff8e9
  const skin=0xffcf9c,hair=0x6b3020,red=0xe92946,yellow=0xffba25,fur=0x89857c
  const path=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n))
  const line=(m,pts,r=.003,c=ink)=>m.tube(pts,r,c,6,11)
  const ring=(m,pos,rad,thick,c,axis='y',n=24)=>{
    m.tube(path(n,t=>axis==='y'?[pos[0]+rad*sin(TAU*t),pos[1],pos[2]+rad*cos(TAU*t)]:
      [pos[0]+rad*sin(TAU*t),pos[1]+rad*cos(TAU*t),pos[2]]),thick,c,6)
  }
  const part=fn=>{const m=new Mesh(10);fn(m);return m.seal()}
  function mei() {
    const body=part(m=>{
      // Puff blouse, flared pinafore, white petticoat and leather shoulder bag.
      m.oval([0,.645,0],[.136,.114,.105],white)
      m.oval([0,.735,0],[.054,.075,.054],skin)
      m.lathe([0,0,0],[[.333,0],[.337,.218,.196],[.362,.224,.197],[.38,.188,.165]],white,36,10,.024)
      m.lathe([0,0,0],[[.352,.207,.18],[.361,.242,.214],[.39,.239,.207],[.48,.198,.163],
        [.57,.151,.118],[.65,.14,.11],[.689,.108,.084],[.693,0]],red,42,10,.027)
      for (const s of sides) {
        m.oval([s*.061,.708,.049],[.068,.022,.06],white)
        m.oval([s*.052,.716,-.047],[.064,.019,.061],white)
        m.tube([[s*.105,.613,-.075],[s*.094,.703,-.062],[s*.093,.726,0],[s*.087,.693,.064],[s*.094,.622,.085]],.024,red)
        m.oval([s*.097,.639,.09],[.011,.012,.009],0xf5a739,10)
      }
      for (const s of sides) {
        m.tube([[-.18,.43,.086*s],[-.164,.5,.115*s],[-.075,.585,.12*s],
          [.038,.654,.114*s],[.109,.715,.057*s],[.113,.728,0]],.019,yellow)
      }
      m.oval([-.202,.424,-.015],[.084,.096,.126],0xde7a12)
      m.oval([-.216,.43,-.02],[.081,.089,.123],yellow)
      m.oval([-.284,.451,-.015],[.017,.057,.109],0xffce37)
      m.oval([-.3,.417,-.017],[.009,.015,.015],0x954116,10)
    })
    const head=part(m=>{
      m.oval([0,.16,.008],[.207,.208,.196],skin,34)
      // Hair cap with a high forehead and a softly scalloped nape.
      const count=46
      for (let i=0;i<=16;i++) {
        const start=m.vertices.length/12
        for (let j=0;j<=count;j++) {
          const a=TAU*j/count
          const phi=(1.69-1.1*cos(a)+.042*cos(11*a))*i/16
          const v=[sin(phi)*sin(a),cos(phi),sin(phi)*cos(a)]
          m.vertex([v[0]*.216,.169+v[1]*.211,v[2]*.207-.005],v,hair)
        }
        if (i) m.strip(start-count-1,count)
      }
      for (let i=-2;i<=2;i++) {
        m.tube([[.017*i,.366,.061],[.033*i,.337,.114],[.039*i,.31-.014*(i%2),.149-.01*Math.abs(i)]],
          [.007,.005,.0001],hair,6)
      }
      for (const s of sides) {
        m.oval([s*.197,.111,.019],[.031,.041,.023],skin,12)
        m.oval([s*.203,.11,.037],[.012,.017,.005],0xe88e71,10)
        m.oval([s*.128,.089,.149],[.029,.011,.01],0xf59a80,12)
        m.at(pose(s*.078,.133,.189,s*.32),()=>{
          m.oval([0,0,0],[.034,.043,.008],0x48241b,16,11)
          m.oval([0,-.004,.004],[.033,.04,.009],white,16)
          m.oval([-s*.003,-.005,.012],[.017,.028,.006],ink,14,11)
          m.oval([-.005,.008,.018],[.0055,.006,.003],white,8,11)
          line(m,[[-.03,.074,-.009],[0,.084,-.013],[.024,.078,-.012]],.0032,hair)
        })
      }
      m.oval([0,.101,.197],[.013,.009,.008],skin,10)
      line(m,[[-.041,.066,.176],[-.026,.058,.178],[0,.054,.179],[.029,.058,.177],[.041,.067,.176]],.003)
    })
    const pigtails=sides.map(s=>part(m=>{
      m.oval([s*.012,0,0],[.045,.051,.049],0xd61a20)
      m.oval([s*.016,.006,-.038],[.03,.028,.024],0xff302e)
      m.tube([[s*.026,0,0],[s*.11,.005,-.023],[s*.177,-.036,-.05],[s*.215,-.087,-.075]],[.036,.081,.066,.018],hair,16)
      for (let i=0;i<13;i++) {
        const d=i*TAU/13
        m.tube([[s*.054,.014,-.018],[s*(.145+.016*cos(d)),-.016+.055*cos(d),-.047+.05*sin(d)],
          [s*(.21+.038*cos(d)),-.08+.051*cos(d),-.079+.046*sin(d)],
          [s*(.21+.048*cos(d)+.021*sin(i*8)),-.135+.065*cos(d),-.098+.066*sin(d)]],
        [.016,.035,.02,.0008],i%3===1?0x55241a:hair,7)
      }
    }))
    const arms=sides.map(s=>part(m=>{
      m.oval([s*.012,-.032,0],[.074,.077,.077],white,16)
      m.oval([s*.017,-.087,0],[.057,.025,.054],0xfff3db,16)
      m.tube([[s*.015,-.082,0],[s*.024,-.157,0],[s*.032,-.234,.034]],[.041,.036,.028],skin,12)
      m.oval([s*.035,-.25,.04],[.036,.047,.036],skin,12)
      m.oval([s*.017,-.245,.067],[.016,.023,.016],skin,10)
    }))
    const thigh=part(m=>{
      m.tube([[0,.026,0],[0,-.09,0],[0,-.181,0]],[.065,.059,.046],skin,14)
      m.oval([0,-.18,0],[.046,.043,.049],skin,12)
    })
    const shin=part(m=>{
      m.tube([[0,0,0],[0,-.085,0],[0,-.17,0]],[.044,.047,.032],skin,14)
      m.tube([[0,-.108,0],[0,-.168,0]],[.045,.041],white,14)
      ring(m,[0,-.109,0],.04,.007,white)
    })
    const boot=part(m=>{
      m.oval([0,-.01,.027],[.058,.053,.099],yellow,16)
      m.oval([0,-.038,.027],[.06,.022,.101],0x67412c,16)
      m.oval([0,.017,.019],[.048,.025,.036],0xf8f3dc,12)
      m.box([0,.035,.027],[.085,.015,.023],yellow)
    })
    return (draw,p,time,talking)=>{
      const w=p.stride,f=p.phase
      // Compensate for leg swing to keep the supporting shoe on the ground.
      const rise=.35*(cos(.55*sin(f)*w)-1)
      const root=pose(p.x,p.y+.411+rise,p.z,p.yaw,0,.024*cos(f)*w)
      const upper=compose(root,pose(0,-.411,0,.071*sin(f)*w,.045*w))
      draw(body,upper)
      const nod=compose(upper,pose(0,.742,0,.12*sin(time*.41)+(talking?.26:0),-.1-.046*sin(time*1.5)))
      draw(head,nod)
      sides.forEach((s,i)=>{
        draw(pigtails[i],compose(nod,pose(s*.185,.265,-.039,0,.16*w*cos(f*2)+.05*sin(time*2),s*.09*w*sin(f*2))))
        draw(arms[i],compose(upper,pose(s*.143,.67,0,0,s*.55*sin(f)*w-.014,s*.242)))
        const swing=-s*.55*sin(f)*w
        const bend=.1+Math.max(0,s*cos(f))*.81*w
        const hip=compose(root,pose(s*.084,0,0,0,swing-bend*.45))
        const knee=compose(hip,pose(0,-.18,0,0,bend))
        const ankle=compose(knee,pose(0,-.17,0,0,-swing-bend*.34))
        draw(thigh,hip);draw(shin,knee);draw(boot,ankle)
      })
    }
  }
  function basket() {
    return part(m=>{
      m.lathe([0,0,0],[[-.19,0],[-.189,.308,.275],[-.14,.357,.31],[.15,.395,.349],[.164,0]],0xb47535,32)
      for (let j=0;j<13;j++) {
        const h=-.155+j*.025
        m.tube(path(42,t=>{
          const r=.347+j*.0038+.003*sin(TAU*16*t+j*PI)
          return [sin(t*TAU)*r,h,.89*r*cos(t*TAU)]
        }),.012,j%2?0xe5b36c:0xd39a50,5)
      }
      for (let i=0;i<16;i++) {
        const a=i*TAU/16
        m.tube([[-.345*sin(a),-.16,.306*cos(a)],[-.4*sin(a),.136,.357*cos(a)]],.009,0xa86932,6)
      }
      ring(m,[0,.15,0],.39,.035,0xf1bd6d,'y',44)
      m.tube(path(28,k=>[.377*cos(PI*k),.148+.426*sin(PI*k),-.06]),.032,0xca8c41,10)
      for (let j=0;j<7;j++) {
        const a=j*2.4,x=.285*sin(a),y=.277+.185*(j%3)/2,z=.245*cos(a)+.046
        m.tube([[x*.38,.12,0],[x,y,z]],.013,0x5d8338,6)
        for(const side of [-1,1]) {
          const angle=a+.51*side
          m.leaf([x*.58,.142,z*.71],[x+.19*sin(angle),.316,z+.183*cos(angle)],
            [.108*cos(angle),0,-.108*sin(angle)],side<0?0x64912b:0xa7b937)
        }
        m.at(pose(x,y,z,.86*sin(a),-.48+.22*cos(a)),()=>{
          for (let i=0;i<15;i++) {
            const q=i*TAU/15
            m.leaf([0,0,.002],[.145*cos(q),.145*sin(q),.02],[.036*sin(q),-.036*cos(q),0],i%2?0xffb414:0xffda30)
          }
          m.oval([0,0,.019],[.062,.062,.022],0x783615,12)
          m.oval([0,0,.037],[.034,.034,.008],0x542510,10)
        })
      }
    })
  }
  function totoro() {
    const rings=[[.1,0],[.125,.43,.4],[.2,.63,.565],[.38,.78,.678],[.66,.86,.743],
      [.98,.877,.757],[1.28,.854,.738],[1.56,.784,.68],[1.86,.695,.625],[2.13,.647,.571],
      [2.3,.58,.504],[2.43,.462,.402],[2.514,.295,.264],[2.565,.12,.131],[2.57,0]]
    function front(x,h) {
      const i=rings.findIndex(([y])=>y>=h),a=rings[i-1],b=rings[i],k=(h-a[0])/(b[0]-a[0])
      const r=a[1]+k*(b[1]-a[1]),d=a[2]+k*(b[2]-a[2])
      return d*Math.sqrt(Math.max(.001,1-(x/r)**2))
    }
    const torso=part(m=>{
      m.lathe([0,0,0],rings,fur,50)
      // Project the ivory bib and its chevrons onto the curved belly.
      for(let i=0;i<=32;i++) {
        const angle=(i/32-.5)*PI,h=1.083+.88*sin(angle)
        const start=m.vertices.length/12
        for (let j=0;j<=36;j++) {
          const x=.722*cos(angle)*(j/18-1)
          m.vertex([x,h,front(x,h)+.012],[x/.88,(h-1.14)*.54,.83],0xffebbf,10)
        }
        if (i) m.strip(start-37,36)
      }
      for(let j=0;j<7;j++) {
        const x=j<3?(j-1)*.272:(j-4.5)*.27, y=(j<3?1.775:1.627)-x*x*.38
        m.tube(path(8,t=>{
          const px=x+.18*(t-.5),h=y+.067*sin(t*PI)
          return [px,h,front(px,h)+.024]
        }),[.005,.017,.023,.028,.03,.028,.023,.017,.005],0x897c67,8)
      }
      for (const s of sides) {
        m.at(pose(s*.342,2.455,0,0,0,-s*.083),()=>{
          m.lathe([0,0,0],[[0,.066,.07],[.114,.063,.063],[.137,.104,.082],[.185,.117,.096],
            [.36,.079,.065],[.51,.031,.035],[.536,.009,.014],[.542,0]],fur,20)
        })
        for(let i=0;i<3;i++) {
          const h=2.096-i*.078
          line(m,[[s*.407,h,front(.407,h)],[s*.614,h+.02-i*.021,.424],
            [s*(.986-.036*i),h+.061-i*.069,.418]],[.008,.007,.0016])
        }
      }
      m.oval([0,2.196,.552],[.102,.042,.053],0x282022,20,11)
      m.oval([0,2.174,.575],[.038,.025,.029],0x281a16,14,11)
      line(m,[[-.098,2.244,.53],[0,2.26,.528],[.098,2.244,.53]],.004,0x625248)
      line(m,path(10,t=>[(t-.5)*.16,2.023-.017*sin(t*PI),.603]),.006)
    })
    const eyes=part(m=>{
      for(const s of sides) m.at(pose(s*.323,2.191,front(.323,2.191),s*.47),()=>{
        m.oval([0,0,0],[.084,.084,.029],0x544640,18,11)
        m.oval([0,-.002,.006],[.079,.078,.028],white,18)
        m.oval([-s*.016,0,.033],[.032,.036,.014],0x241d19,12,11)
        m.oval([-s*.012,.014,.047],[.007,.007,.004],white,8,11)
      })
    })
    const blink=part(m=>{
      for (const s of sides) line(m,path(9,t=>{
        const x=s*(.245+t*.147)
        return [x,2.183+.025*sin(t*PI),front(x,2.19)+.012]
      }),.008)
    })
    const mouth=part(m=>{
      m.oval([0,0,0],[.119,.076,.025],0x492223,22,11)
      m.oval([0,-.035,.013],[.079,.031,.013],0xc76455,18,11)
      m.oval([0,.043,.014],[.086,.02,.011],0xfff4cc,18,11)
    })
    const tail=part(m=>{
      m.oval([0,.11,-.235],[.309,.249,.429],0x80796e,22)
      for(let i=-3;i<=3;i++) {
        const x=i*.071
        m.tube([[x,.08,-.39],[x,.138,-.56+x*x*2],[x+.012,.178,-.695+x*x*3]],
          [.062,.07,.004],0x80796e,8)
      }
    })
    const paw=part(m=>{
      m.oval([0,.14,.022],[.236,.151,.315],fur,18)
      for(const d of [-1,0,1]) m.tube([[d*.085,.094,.257],[d*.093,.058,.353]],[.034,.002],ink)
    })
    // The limbs are built once along +Y. Position each between its two
    // joints so both paws can reach the ears without stretching the body.
    const arm=part(m=>m.tube([[0,0,0],[0,.37,0],[0,.78,0],[0,1,0]],
      [.133,.174,.185,.177],fur,18))
    const forearm=part(m=>m.tube([[0,0,0],[0,.4,0],[0,.77,0],[0,1,0]],
      [.177,.172,.146,.124],fur,18))
    const elbow=part(m=>m.oval([0,0,0],[.181,.181,.181],fur,18))
    const hand=part(m=>{
      m.oval([0,0,0],[.134,.146,.129],fur,18)
      for(const d of [-1,0,1]) {
        m.oval([d*.057,.091,.014],[.046,.084,.077],fur,12)
        m.tube([[d*.057,.127,.059],[d*.061,.183,.057],[d*.059,.209,.037]],
          [.024,.014,.003],ink,8)
      }
    })
    const link=(a,b)=>{
      const y=sub(b,a),x=unit(cross(y,[0,0,1])),z=unit(cross(x,y))
      return [x[0],y[0],z[0],a[0],x[1],y[1],z[1],a[1],x[2],y[2],z[2],a[2]]
    }
    const flowers=basket()
    return (draw,p,time,state={})=>{
      const lift=state.listen || 0,arc=sin(PI*lift),open=state.mouth || 0
      const w=p.stride,f=p.phase
      const root=pose(p.x,p.y,p.z,p.yaw)
      const sway=compose(root,pose(0,.009*sin(time*1.9)+.057*Math.abs(cos(f))*w,0,.028*w*sin(f),.008*sin(time)+.052*lift,.036*sin(f)*w+.035*lift))
      draw(torso,sway)
      draw(time%4.9>4.71?blink:eyes,sway)
      if (open>.038) {
        const jaw=pose(0,2.01-.019*open,.616)
        jaw[0]=.69+.31*open
        jaw[5]=.12+.94*open
        draw(mouth,compose(sway,jaw))
      }
      draw(tail,compose(sway,pose(0,.43,-.55,.317*sin(time*2.3),.24)))
      // Gently set the basket down before raising the paws.
      const down=Math.min(1,lift*1.65)
      draw(flowers,compose(root,pose(0,1.029-.818*down+.055*w*Math.abs(cos(f)),.986+.16*down,
        0,.037*cos(f)*w,.016*sin(time*1.62)*(1-down))))
      sides.forEach((s,i)=>{
        const shoulder=[s*.6,1.751,.145]
        const joint=[s*(.746+.189*lift+.12*arc),1.45+.62*lift,.516-.555*lift+.13*arc]
        const palm=[s*(.395+.135*lift+.45*arc),1.38+1.19*lift-.14*arc,.891-.96*lift+.18*arc]
        draw(arm,compose(sway,link(shoulder,joint)))
        draw(elbow,compose(sway,pose(...joint)))
        draw(forearm,compose(sway,link(joint,palm)))
        draw(hand,compose(sway,pose(...palm,0,.57*(1-lift),s*(1.55-1.22*lift))))
        draw(paw,compose(root,pose(s*.377,.009+.118*w*Math.max(0,s*sin(f)),s*.26*cos(f)*w,0,.14*w*s*sin(f))))
      })
    }
  }
  const api={mei,totoro}
  if (typeof module!=='undefined') module.exports=api
  else window.Characters=api
})()
