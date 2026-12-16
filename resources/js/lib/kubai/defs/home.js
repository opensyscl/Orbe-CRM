import{defineIcon as s,KR as o,f,OL as e,R as h,rp as l,rr as d,at as i}from"../kit.js";var g=s({name:"home",category:"home",tags:["house","start","main","building"],variants:["plus","check","x","heart","star","lock","search","cog","sparkle"],svg:r=>{const t=l([[3.6,12.6],[15.5,2.4],[27.4,12.6]],[1.4,2.2,1.4]),a=l(h(13.2,15.6,4.6,7.4),[1.2,1.2,0,0]);return`
    <g filter="${r.sh}"><g filter="${r.hi}"><path d="${d(7.4,10.6,16.2,12.4,o)}" fill="${r.loS}"/></g></g>
    <path d="${d(7.4,10.6,16.2,12.4,o)}" ${e}/>
    <path d="${a}" fill="${r.pure("#2F6FE0")}"/>
    <g data-n="door"><path d="${a}" fill="#fff"/></g>
    <g filter="${r.hi}"><path d="${t}" fill="${r.upS}"/></g>
    <path d="${t}" ${e}/>`},target:r=>({door:r?-.4:1}),draw(r,t){i(t.door,{transform:`translate(13.2 0) scale(${f(Math.abs(r.door)<.001?.001:r.door)} 1) translate(-13.2 0)`})}});export{g as default};
