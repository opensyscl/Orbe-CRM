import{defineIcon as l,KR as f,f as r,OL as i,R as c,rp as d,rr as o,circ as n,at as e}from"../kit.js";var s=l({name:"user-round",category:"people",tags:["avatar","profile","account","person","member"],variants:["plus","minus","check","x","lock","search","cog","star","heart","clock","sync","alert","info","sparkle"],svg:a=>{const t=o(5.2,2.2,20.6,20.6,f);return`<clipPath id="${a.id("cd")}"><path d="${t}"/></clipPath>
      <g filter="${a.sh}"><g filter="${a.hi}"><path d="${t}" fill="${a.loS}"/></g></g>
      <g clip-path="url(#${a.id("cd")})"><path data-n="body" d="${d(c(7.2,16.4,16.6,9),[6.6,6.6,0,0])}" fill="#fff"/></g>
      <path data-n="head" d="${n(15.5,9.4,4.2)}" fill="#fff"/>
      <path d="${t}" ${i}/>`},target:a=>({lift:a?-1.2:0}),draw(a,t){e(t.head,{transform:`translate(0 ${r(a.lift)})`}),e(t.body,{transform:`translate(0 ${r(a.lift*.75)})`})}});export{s as default};
