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
  // --- Additional My Neighbor Totoro cast (Miyazaki cel-shaded 3D rigs) ---

  function chuTotoro() {
    const blue=0x5183b8,belly=0xfff2d6,mark=0x5c728a
    const body=part(m=>{
      m.lathe([0,0,0],[[.04,0],[.06,.26,.24],[.16,.38,.34],[.34,.42,.37],
        [.56,.38,.34],[.74,.30,.27],[.86,.22,.20],[.93,.10,.10],[.95,0]],blue,32)
      m.oval([0,.38,.19],[.29,.27,.20],belly,24)
      for(let i=-1;i<=1;i++) {
        const x=i*.12
        m.tube(path(6,t=>[x+(t-.5)*.08,.53+.03*sin(t*PI),.355-Math.abs(x)*.16]),
          [.004,.011,.015,.017,.015,.011,.004],mark,6)
      }
      for(const s of sides) {
        m.at(pose(s*.15,.89,0,0,0,-s*.12),()=>{
          m.lathe([0,0,0],[[0,.042,.042],[.08,.055,.046],[.22,.034,.03],[.31,.008,.008],[.32,0]],blue,14)
        })
        m.at(pose(s*.135,.74,.255,s*.35),()=>{
          m.oval([0,0,0],[.042,.044,.015],0x3b3532,12,11)
          m.oval([0,0,.005],[.039,.041,.015],white,12)
          m.oval([-s*.006,0,.017],[.017,.019,.008],ink,10,11)
          m.oval([-s*.008,.008,.024],[.005,.005,.003],white,6,11)
        })
        for(let w=0;w<2;w++) {
          line(m,[[s*.17,.68-w*.04,.24],[s*.33,.69-w*.055,.21]],[.004,.0015])
        }
        m.oval([s*.16,.06,.05],[.105,.062,.14],blue,12)
      }
      m.oval([0,.73,.285],[.035,.018,.02],0x302725,10,11)
      m.oval([0,.22,-.32],[.12,.11,.19],blue,14)
    })
    const arm=part(m=>{
      m.tube([[0,0,0],[0,-.18,.07],[0,-.31,.16]],[.078,.066,.048],blue,12)
      m.oval([0,-.32,.17],[.052,.056,.052],blue,10)
    })
    const sack=part(m=>{
      m.lathe([0,0,0],[[0,0],[.03,.15,.13],[.12,.18,.16],[.24,.13,.12],[.31,.05,.05],[.37,.09,.08],[.39,0]],0xd9c298,18)
      ring(m,[0,.30,0],.055,.012,0x8b5a2b,'y',14)
    })
    const rod=part(m=>{
      m.tube([[0,0,0],[0,.14,.42],[0,.28,.95],[0,.33,1.48],[0,.24,1.92]],
        [.024,.02,.016,.011,.006],0x8c6838,8)
      m.tube([[0,.24,1.92],[0,-.25,1.94],[0,-.82,1.94]],.004,0xe8efe8,5,11)
      m.oval([0,-.82,1.94],[.032,.042,.032],0xe83b2e,10)
      m.oval([0,-.845,1.94],[.031,.025,.031],white,10)
    })
    const bucket=part(m=>{
      m.lathe([0,0,0],[[0,0],[.01,.14,.14],[.28,.18,.18],[.29,.165,.165],[.05,.12,.12]],0x9e92a8,18)
      ring(m,[0,.275,0],.182,.011,0x5a5061,'y',20)
      m.tube(path(14,k=>[.18*cos(PI*k),.27+.16*sin(PI*k),0]),.009,0x675f6d,6)
    })
    return (draw,p,time,mode='curious')=>{
      const hop=mode==='fishing'?0:Math.abs(sin(time*2.7+p.phase))*.16
      const root=pose(p.x,p.y+hop,p.z,p.yaw,mode==='fishing'?.06:.04*sin(time*2.7+p.phase),.03*sin(time*1.6+p.phase))
      draw(body,root)
      if (mode==='fishing') {
        const dip=.09*sin(time*1.85+p.phase)+.03*sin(time*5.1+p.phase)
        draw(arm,compose(root,pose(-.33,.58,.08,0,-.45+dip,-.18)))
        draw(arm,compose(root,pose(.33,.58,.08,0,-.95+dip,.12)))
        draw(rod,compose(root,pose(.26,.46,.28,0,dip,0)))
        draw(bucket,compose(pose(p.x,p.y,p.z,p.yaw),pose(.56,0,.18)))
      } else {
        draw(arm,compose(root,pose(-.33,.58,.06,0,-.2+.22*sin(time*2.7+p.phase),-.2)))
        draw(arm,compose(root,pose(.33,.58,.06,0,-.55+.15*sin(time*2.2+p.phase),.18)))
        draw(sack,compose(root,pose(.36,.16,.24,0,.12*sin(time*2.7+p.phase),0)))
      }
    }
  }

  function chibiTotoro() {
    const cream=0xfffdf5
    const body=part(m=>{
      m.lathe([0,0,0],[[.02,0],[.04,.16,.15],[.14,.22,.20],[.28,.21,.19],
        [.41,.15,.14],[.48,.08,.08],[.50,0]],cream,24)
      for(const s of sides) {
        m.at(pose(s*.075,.47,0,0,0,-s*.14),()=>{
          m.lathe([0,0,0],[[0,.028,.028],[.07,.034,.028],[.17,.014,.014],[.21,0]],cream,12)
        })
        m.at(pose(s*.07,.37,.155,s*.35),()=>{
          m.oval([0,0,0],[.025,.028,.012],ink,10,11)
          m.oval([-s*.005,.008,.011],[.007,.007,.004],white,6,11)
        })
        m.oval([s*.085,.03,.03],[.055,.032,.075],cream,10)
      }
      m.oval([0,.11,-.21],[.075,.07,.12],cream,12)
    })
    const miniRod=part(m=>{
      m.tube([[0,0,0],[0,.11,.28],[0,.20,.65],[0,.15,1.02]],[.014,.011,.008,.004],0x7e5e32,6)
      m.tube([[0,.15,1.02],[0,-.55,1.03]],.003,0xeef4ee,4,11)
      m.oval([0,-.55,1.03],[.022,.028,.022],0xff6d4d,8)
    })
    return (draw,p,time,mode='hopping')=>{
      const bounce=mode==='fishing'?0:Math.pow(Math.abs(sin(time*3.4+p.phase)),1.4)*.22
      const root=pose(p.x,p.y+bounce,p.z,p.yaw,mode==='fishing'?.05:.09*sin(time*3.4+p.phase),.05*cos(time*2.2+p.phase))
      draw(body,root)
      if (mode==='fishing') {
        draw(miniRod,compose(root,pose(.13,.27,.14,0,.11*sin(time*2.3+p.phase),0)))
      }
    }
  }

  function susuwatari() {
    const soot=0x262228
    const sprite=part(m=>{
      m.oval([0,0,0],[.115,.108,.112],soot,16)
      for(let i=0;i<14;i++) {
        const phi=Math.acos(1-2*(i+.5)/14),theta=i*2.39996
        const d=[sin(phi)*cos(theta),cos(phi),sin(phi)*sin(theta)]
        m.tube([[d[0]*.08,d[1]*.08,d[2]*.08],[d[0]*.155,d[1]*.155,d[2]*.155]],[.028,.004],soot,5)
      }
      for(const s of sides) {
        m.oval([s*.042,.015,.098],[.032,.034,.014],white,12,11)
        m.oval([s*.040,.015,.110],[.011,.012,.006],ink,8,11)
      }
    })
    return (draw,p,time,shy=0)=>{
      for(let i=0;i<3;i++) {
        const a=i*TAU/3+time*.7+p.phase
        const r=.26+shy*.42
        const x=p.x+sin(a)*r
        const y=p.y+.24+i*.11+.09*sin(time*3.2+i*1.9+p.phase)+shy*.35
        const z=p.z+cos(a)*r
        draw(sprite,pose(x,y,z,p.yaw+.35*sin(time*2.1+i),0,.14*sin(time*4.3+i)))
      }
    }
  }

  function satsuki() {
    const shirt=0xffe159,skirt=0xe85d38,bob=0x3e241b,shoe=0x7c7db5
    const torso=part(m=>{
      m.oval([0,.88,0],[.155,.15,.11],shirt,20)
      m.oval([0,1.03,0],[.055,.075,.055],skin,14)
      for(const s of sides) {
        m.oval([s*.068,1.01,.052],[.065,.022,.058],0xfff3a8,12)
        m.tube([[s*.105,.82,-.08],[s*.098,.99,-.06],[s*.095,1.02,0],[s*.092,.98,.065],[s*.098,.82,.09]],.022,skirt,8)
      }
      m.lathe([0,0,0],[[.46,0],[.47,.275,.235],[.58,.235,.195],[.74,.175,.14],[.86,.155,.12],[.88,0]],skirt,32)
      for(const s of sides) {
        m.tube([[s*.082,.48,0],[s*.082,.25,0],[s*.082,.05,0]],[.052,.044,.034],skin,12)
        m.tube([[s*.082,.13,0],[s*.082,.04,0]],[.042,.038],white,10)
        m.oval([s*.082,.038,.032],[.055,.042,.098],shoe,14)
      }
    })
    const head=part(m=>{
      m.oval([0,.16,.008],[.175,.185,.17],skin,26)
      m.oval([0,.195,-.02],[.196,.185,.195],bob,26)
      m.lathe([0,0,0],[[.02,.188,.185],[.12,.198,.195],[.26,.192,.188],[.35,.135,.135],[.385,0]],bob,26)
      for(let i=-3;i<=3;i++) {
        m.tube([[i*.034,.32,.095],[i*.038,.27,.148],[i*.038,.22,.166]],[.022,.016,.004],bob,6)
      }
      for(const s of sides) {
        m.oval([s*.105,.10,.135],[.025,.011,.01],0xf49b82,10)
        m.at(pose(s*.068,.15,.162,s*.28),()=>{
          m.oval([0,0,0],[.028,.034,.008],white,12)
          m.oval([0,-.002,.007],[.015,.024,.006],ink,10,11)
          m.oval([-.004,.007,.012],[.005,.005,.003],white,6,11)
          line(m,[[-.024,.055,-.006],[0,.063,-.008],[.024,.056,-.008]],.003,bob)
        })
      }
      line(m,[[-.04,.078,.156],[0,.066,.162],[.04,.078,.156]],.004)
    })
    const leftArm=part(m=>{
      m.oval([0,-.03,0],[.065,.068,.065],shirt,14)
      m.tube([[0,-.07,0],[0,-.24,.01],[0,-.38,.03]],[.036,.032,.025],skin,10)
      m.oval([0,-.40,.035],[.032,.042,.03],skin,10)
    })
    const rightArm=part(m=>{
      m.oval([0,-.03,0],[.065,.068,.065],shirt,14)
      m.tube([[0,-.07,0],[0,-.23,.02],[0,-.38,.05]],[.036,.032,.025],skin,10)
      m.oval([0,-.41,.055],[.035,.046,.032],skin,10)
    })
    return (draw,p,time,wave=0)=>{
      const root=pose(p.x,p.y,p.z,p.yaw,0,.025*sin(time*1.6+p.phase))
      draw(torso,root)
      draw(head,compose(root,pose(0,1.05,0,.1*sin(time*1.1+p.phase),-.04-.08*wave,.06*wave*sin(time*4.5))))
      draw(leftArm,compose(root,pose(-.18,.97,0,0,.08*sin(time*1.5+p.phase),-.18)))
      const raise=wave*(2.65+.26*sin(time*6.2+p.phase))
      draw(rightArm,compose(root,pose(.18,.97,0,0,.12*wave,.22+raise)))
    }
  }

  function tatsuo() {
    const shirt=0xf4ead2,pants=0x6f684e,hairC=0x3a251c,bag=0x7c4b27,shoe=0x4a3222
    const torso=part(m=>{
      m.lathe([0,0,0],[[.82,.19,.14],[1.06,.21,.15],[1.32,.23,.15],[1.42,.15,.12],[1.45,0]],shirt,26)
      m.oval([0,1.46,0],[.068,.09,.068],skin,14)
      m.box([0,.86,0],[.41,.07,.30],0x523a24)
      for(const s of sides) {
        m.tube([[s*.105,.86,0],[s*.105,.46,0],[s*.105,.07,0]],[.092,.078,.062],pants,14)
        m.oval([s*.105,.048,.045],[.068,.048,.128],shoe,14)
      }
      m.box([-.24,.88,-.02],[.10,.26,.31],bag)
      m.tube([[-.22,1.0,.08],[-.04,1.22,.15],[.14,1.41,.04],[.12,1.40,-.09],[-.22,1.0,-.08]],.018,0x5e381c,6)
    })
    const head=part(m=>{
      m.oval([0,.18,.01],[.165,.195,.165],skin,24)
      m.oval([0,.235,-.02],[.18,.16,.182],hairC,24)
      for(let i=-3;i<=3;i++) {
        m.tube([[i*.035,.35,.06],[i*.042,.31,.13],[i*.04,.27,.155]],[.024,.018,.006],hairC,6)
      }
      for(const s of sides) {
        m.at(pose(s*.064,.185,.156,s*.16),()=>{
          m.oval([0,0,0],[.022,.022,.007],white,10)
          m.oval([0,0,.006],[.011,.014,.005],ink,8,11)
          ring(m,[0,0,.014],.042,.005,0x3c342e,'z',16)
        })
      }
      line(m,[[-.022,.185,.17],[.022,.185,.17]],.005,0x3c342e)
      line(m,[[-.044,.095,.156],[0,.082,.162],[.044,.095,.156]],.0045)
    })
    const leftArm=part(m=>{
      m.tube([[0,0,0],[-.02,-.24,.02],[-.03,-.44,.05]],[.068,.055,.044],shirt,12)
      m.tube([[-.03,-.44,.05],[-.03,-.54,.08]],[.04,.035],skin,10)
      m.oval([-.03,-.56,.09],[.04,.05,.038],skin,10)
    })
    const rightArm=part(m=>{
      m.tube([[0,0,0],[.02,-.24,.02],[.03,-.44,.05]],[.068,.055,.044],shirt,12)
      m.tube([[.03,-.44,.05],[.03,-.54,.08]],[.04,.035],skin,10)
      m.oval([.03,-.56,.09],[.042,.052,.038],skin,10)
    })
    return (draw,p,time,wave=0)=>{
      const root=pose(p.x,p.y,p.z,p.yaw,0,.015*sin(time*1.3+p.phase))
      draw(torso,root)
      draw(head,compose(root,pose(0,1.48,0,.08*sin(time*.9+p.phase),-.04-.09*wave,0)))
      draw(leftArm,compose(root,pose(-.24,1.35,0,0,.05,-.1)))
      const raise=wave*(2.45+.22*sin(time*5.1+p.phase))
      draw(rightArm,compose(root,pose(.24,1.35,0,0,.14*wave,.14+raise)))
    }
  }

  function yasuko() {
    const cardi=0xe6dcf0,skirt=0x6e90a8,hairC=0x3d251e,shoe=0x5d463e
    const torso=part(m=>{
      m.lathe([0,0,0],[[.78,.17,.13],[1.02,.185,.14],[1.26,.195,.135],[1.35,.13,.11],[1.38,0]],cardi,26)
      m.oval([0,1.12,.11],[.075,.18,.04],0xfff9ee,14)
      m.oval([0,1.39,0],[.058,.08,.058],skin,14)
      m.lathe([0,0,0],[[.22,0],[.24,.30,.26],[.46,.25,.21],[.74,.18,.145],[.82,.17,.13],[.84,0]],skirt,30)
      for(const s of sides) {
        m.tube([[s*.078,.24,0],[s*.078,.05,0]],[.045,.036],skin,10)
        m.oval([s*.078,.038,.035],[.054,.038,.105],shoe,12)
      }
    })
    const head=part(m=>{
      m.oval([0,.165,.008],[.158,.182,.158],skin,24)
      m.oval([0,.205,-.02],[.176,.175,.18],hairC,24)
      m.lathe([0,0,0],[[-.08,.185,.175],[.06,.19,.182],[.22,.182,.178],[.34,.12,.12],[.37,0]],hairC,24)
      for(const s of sides) {
        m.oval([s*.09,.105,.13],[.024,.01,.01],0xf2a190,10)
        m.at(pose(s*.06,.165,.15,s*.22),()=>{
          m.oval([0,0,0],[.023,.026,.007],white,10)
          m.oval([0,0,.006],[.012,.017,.005],ink,8,11)
          m.oval([-.003,.005,.01],[.004,.004,.002],white,6,11)
        })
      }
      line(m,[[-.038,.088,.148],[0,.076,.154],[.038,.088,.148]],.004)
    })
    const leftArm=part(m=>{
      m.tube([[0,0,0],[-.02,-.22,.02],[-.03,-.40,.06]],[.058,.048,.038],cardi,12)
      m.oval([-.03,-.44,.07],[.036,.044,.034],skin,10)
    })
    const rightArm=part(m=>{
      m.tube([[0,0,0],[.02,-.22,.02],[.03,-.40,.06]],[.058,.048,.038],cardi,12)
      m.oval([.03,-.44,.07],[.036,.044,.034],skin,10)
    })
    return (draw,p,time,wave=0)=>{
      const root=pose(p.x,p.y,p.z,p.yaw,0,.018*sin(time*1.4+p.phase))
      draw(torso,root)
      draw(head,compose(root,pose(0,1.41,0,.09*sin(time*1.0+p.phase),-.04-.08*wave,.04*wave*sin(time*3.8))))
      draw(leftArm,compose(root,pose(-.20,1.29,0,0,.08,-.12)))
      const raise=wave*(2.35+.24*sin(time*4.8+p.phase))
      draw(rightArm,compose(root,pose(.20,1.29,0,0,.15*wave,.16+raise)))
    }
  }

  function catbus() {
    const ochre=0xc98a42,stripe=0x4b3120,cream=0xf5dfb0,windowGlow=0xffb44a,eyeGlow=0xfff36e
    const body=part(m=>{
      // Long plush cat-bus torso along +Z (front is +Z, tail is -Z).
      m.oval([0,1.02,0],[.82,.72,1.95],ochre,28)
      m.oval([0,.66,.12],[.64,.38,1.55],cream,22)
      // Dark tabby stripes across the back.
      for(const z of [-1.25,-.65,-.05,.55,1.15]) {
        m.oval([0,1.38,z],[.76,.39,.20],stripe,18)
      }
      // Glowing amber side bus windows with dark fur frames.
      for(const s of sides) for(const z of [-.95,-.25,.45]) {
        m.box([s*.79,1.08,z],[.08,.50,.48],stripe)
        m.box([s*.82,1.08,z],[.05,.38,.36],windowGlow,12)
      }
      // Glowing roof destination board & two tiny glowing roof mice.
      m.box([0,1.76,1.22],[.64,.24,.18],stripe)
      m.box([0,1.76,1.31],[.52,.16,.05],0xffe596,12)
      for(const s of sides) {
        m.oval([s*.56,1.72,1.26],[.08,.07,.12],0xd4a49a,10)
        m.oval([s*.56,1.73,1.37],[.045,.045,.03],0xff94a8,8,12)
      }
      // Wide expressive cat head at +Z.
      m.oval([0,1.12,1.98],[.88,.68,.64],ochre,26)
      m.oval([0,1.44,1.98],[.66,.35,.52],stripe,20)
      // Pointed cat ears.
      for(const s of sides) {
        m.at(pose(s*.58,1.62,1.88,0,0,-s*.24),()=>{
          m.lathe([0,0,0],[[0,.24,.18],[.24,.18,.13],[.48,.07,.06],[.56,0]],stripe,14)
        })
        // Bright glowing headlight eyes!
        m.at(pose(s*.40,1.24,2.52,s*.24),()=>{
          m.oval([0,0,0],[.21,.22,.08],stripe,16,11)
          m.oval([0,0,.03],[.18,.19,.07],eyeGlow,16,12)
          m.oval([0,0,.10],[.045,.13,.02],ink,10,11)
        })
        // Long whiskers.
        for(let w=0;w<3;w++) {
          line(m,[[s*.58,1.02-w*.08,2.45],[s*1.32,1.08-w*.14,2.35]],[.014,.005],ink)
        }
      }
      // Rosy nose & giant iconic Cheshire grin.
      m.oval([0,1.06,2.60],[.11,.065,.06],0xb85a3a,12)
      m.oval([0,.82,2.50],[.66,.22,.16],0xfffcf0,20,12)
      line(m,path(12,t=>[(t-.5)*1.24,.82-.12*sin(t*PI),2.66]),.012,ink)
      for(let i=-4;i<=4;i++) {
        const x=i*.14
        line(m,[[x,.95-x*x*.2,2.63],[x,.68+x*x*.18,2.63]],.01,ink)
      }
    })
    const tail=part(m=>{
      m.tube([[0,0,0],[0,.14,-.55],[0,.45,-1.15],[0,.62,-1.72]],[.24,.28,.31,.16],ochre,14)
      for(const z of [-.55,-1.15]) m.oval([0,.28-z*.22,z],[.30,.30,.15],stripe,12)
    })
    const leg=part(m=>{
      m.tube([[0,0,0],[0,-.38,.06],[0,-.72,.14]],[.15,.13,.11],ochre,10)
      m.oval([0,-.36,.06],[.14,.08,.14],stripe,10)
      m.oval([0,-.74,.18],[.13,.09,.17],ochre,10)
    })
    // Soft volumetric headlight beam cone (kind=16, rendered in glow pass).
    const beam=(()=>{
      const m=new Mesh(16),segs=20,rings=8
      for(let i=0;i<=rings;i++) {
        const t=i/rings,z=t*9.2,r=.18+t*2.15
        const start=m.vertices.length/12
        for(let j=0;j<=segs;j++) {
          const a=TAU*j/segs,s=sin(a),c=cos(a)
          m.vertex([r*s,r*c,z],[s,c,-.22],0xffea8a,16,j/segs,t)
        }
        if(i) m.strip(start-segs-1,segs)
      }
      return m.seal()
    })()
    return {
      solid(draw,p,time) {
        const gall=time*10.5
        const root=pose(p.x,p.y+.18*sin(gall),p.z,p.yaw,.06*sin(gall),.05*cos(gall*.5))
        draw(body,root)
        draw(tail,compose(root,pose(0,1.05,-1.88,.32*sin(time*4.2),.18*sin(time*2.6),0)))
        for(let i=0;i<6;i++) {
          const z=1.22-i*.52
          for(const s of sides) {
            const ph=gall+i*.85+(s<0?0:PI*.7)
            draw(leg,compose(root,pose(s*.64,.55,z,0,.58*sin(ph),s*.15)))
          }
        }
      },
      glow(draw,p,time) {
        const gall=time*10.5
        const root=pose(p.x,p.y+.18*sin(gall),p.z,p.yaw,.06*sin(gall),.05*cos(gall*.5))
        for(const s of sides) {
          draw(beam,compose(root,pose(s*.40,1.22,2.62,s*.08,.12,0)))
        }
      }
    }
  }

  function streamLife() {
    const frog=part(m=>{
      m.oval([0,.07,0],[.11,.085,.13],0x6ab845,14)
      m.oval([0,.04,.02],[.09,.05,.10],0xdaf09a,12)
      for(const s of sides) {
        m.oval([s*.055,.145,.075],[.032,.034,.032],0x6ab845,10)
        m.oval([s*.055,.152,.098],[.022,.024,.014],0xfff3a0,8,11)
        m.oval([s*.055,.152,.108],[.011,.012,.007],ink,6,11)
        m.oval([s*.10,.035,-.04],[.05,.04,.08],0x559e36,10)
      }
    })
    const fish=part(m=>{
      m.oval([0,0,0],[.055,.085,.19],0xf29f4b,14)
      m.oval([0,-.025,0],[.045,.045,.15],0xfff2cc,12)
      m.leaf([0,0,-.15],[0,.09,-.31],[.015,0,0],0xe87b35)
      m.leaf([0,0,-.15],[0,-.09,-.31],[.015,0,0],0xe87b35)
      for(const s of sides) m.oval([s*.042,.022,.12],[.015,.016,.015],ink,8,11)
    })
    const butterflyWings=[0xffe96b,0x8ad8ff,0xffb3cf].map(c=>[
      part(m=>{
        m.leaf([0,0,0],[.11,.03,.05],[0,0,.055],c)
        m.leaf([0,0,0],[.08,-.01,-.05],[0,0,.04],c)
      }),
      part(m=>{
        m.leaf([0,0,0],[-.11,.03,.05],[0,0,-.055],c)
        m.leaf([0,0,0],[-.08,-.01,-.05],[0,0,-.04],c)
      })
    ])
    const dragonfly=part(m=>{
      m.tube([[0,0,-.20],[0,0,.14]],[.008,.018],0x3eb8c7,8)
      m.oval([0,0,.16],[.026,.024,.026],0x278594,8)
      for(const s of sides) for(const z of [.02,.08]) {
        m.leaf([0,.01,z],[s*.18,.025,z-.02],[0,0,.024],0xdbf8ff)
      }
    })
    return {
      frog(draw,p,time) {
        const cycle=(time*.75+p.phase)%4.2
        const hop=cycle<.42?sin(cycle/.42*PI)*.26:0
        draw(frog,pose(p.x,p.y+hop,p.z,p.yaw,hop*.7,0))
      },
      fish(draw,p,time) {
        const cycle=(time*.85+p.phase)%5.4
        if (cycle>1.15) return null
        const u=cycle/1.15
        const arc=sin(u*PI)*.88
        const z=p.z+(u-.5)*1.45
        const pitch=cos(u*PI)*-1.05
        draw(fish,pose(p.x,p.y+arc,z,p.yaw,pitch,0))
        return u<.18 || u>.82 ? {x:p.x,y:p.y+.04,z} : null
      },
      butterfly(draw,p,time,palette=0) {
        const t=time*1.35+p.phase
        const x=p.x+sin(t)*.85,y=p.y+.32*sin(t*1.7),z=p.z+cos(t*.85)*.85
        const yaw=Math.atan2(cos(t)*.85,-sin(t*.85)*.85*.85)
        const flap=sin(time*15.5+p.phase)*.95
        const [L,R]=butterflyWings[palette%butterflyWings.length]
        const root=pose(x,y,z,yaw,.15,0)
        draw(L,compose(root,pose(0,0,0,0,0,flap)))
        draw(R,compose(root,pose(0,0,0,0,0,-flap)))
      },
      dragonfly(draw,p,time) {
        const t=time*1.8+p.phase
        const x=p.x+sin(t*1.1)*1.1,y=p.y+.18*sin(t*2.4),z=p.z+cos(t*.9)*1.3
        const yaw=Math.atan2(cos(t*1.1)*1.2,-sin(t*.9)*1.17)
        draw(dragonfly,pose(x,y,z,yaw,.08*sin(t*3),0))
      }
    }
  }

  const api={mei,totoro,chuTotoro,chibiTotoro,susuwatari,satsuki,tatsuo,yasuko,catbus,streamLife}
  if (typeof module!=='undefined') module.exports=api
  else window.Characters=api
})()
