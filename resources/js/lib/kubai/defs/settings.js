import{defineIcon as i,f as g,OL as o,circ as f,gear as h,at as r}from"../kit.js";const n=h(6,11.4,9);var d=i({name:"settings",category:"interface",tags:["gear","cog","preferences","options","config"],svg:t=>`
    <g filter="${t.sh}"><g filter="${t.hi}"><g data-n="gear"><path d="${n}" fill="${t.loS}"/></g></g></g><g data-n="gearO"><path d="${n}" ${o}/></g>
    <path d="${f(15.5,12.5,5.8)}" fill="#fff"/>
    <g filter="${t.hi}"><path data-n="hub" fill="${t.upS}"/></g>
    <path data-n="hubO" ${o}/>`,target:t=>({rot:t?60:0,hub:t?2.9:3.5}),draw(t,a){r(a.gear,{transform:`rotate(${g(t.rot)} 15.5 12.5)`}),r(a.gearO,{transform:`rotate(${g(t.rot)} 15.5 12.5)`});const e=f(15.5,12.5,t.hub);r(a.hub,{d:e}),r(a.hubO,{d:e})}});export{d as default};
