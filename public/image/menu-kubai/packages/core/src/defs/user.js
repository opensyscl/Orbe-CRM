import{defineIcon as c,f as r,OL as e,rp as i,circ as f,at as l}from"../kit.js";var d=c({name:"user",category:"people",tags:["person","account","profile","avatar"],variants:["plus","minus","check","x","lock","search","cog","star","heart","clock","alert","sync","sparkle","bolt"],svg:a=>{const t=f(15.5,12.5,11.5);return`<clipPath id="${a.id("av")}"><path d="${t}"/></clipPath>
      <g filter="${a.sh}"><g filter="${a.hi}"><path d="${t}" fill="${a.loS}"/></g></g>
      <g clip-path="url(#${a.id("av")})">
        <path data-n="body" d="${i([[5,27],[5,22],[10.4,17.4],[20.6,17.4],[26,22],[26,27]],[0,0,4,4,0,0])}" fill="#fff"/>
      </g>
      <circle data-n="head" cx="15.5" cy="10.4" r="4.4" fill="#fff"/>
      <path d="${t}" ${e}/>`},target:a=>({lift:a?-1.2:0}),draw(a,t){l(t.head,{cy:r(10.4+a.lift)}),l(t.body,{transform:`translate(0 ${r(a.lift*.75)})`})}});export{d as default};
