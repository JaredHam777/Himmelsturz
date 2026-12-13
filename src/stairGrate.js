export function stairGrate(bar,{steel,edge,black,gold}){
  return function add(x,y,z,width,depth){
    const rim=.043
    const insideWidth=width-2*rim
    const insideDepth=depth-2*rim
    // Match the hall's square steel grid and inset brass edge strips.
    for(const side of [-1,1]){
      const sideX=x+side*(width-rim)/2
      bar(black,sideX,y-.042,z,rim,.084,depth)
      bar(gold,sideX,y+.003,z,.026,.012,depth-.025)
      bar(edge,x,y-.041,z+side*(depth-rim)/2,insideWidth,.082,rim)
    }
    const longBars=Math.max(1,Math.round(insideWidth/.11))
    for(let i=0;i<longBars;i++){
      const offset=((i+.5)/longBars-.5)*insideWidth
      bar(i%5===0?edge:steel,x+offset,y-.035,z,.031,.07,insideDepth)
    }
    const crossBars=Math.max(1,Math.round(insideDepth/.14))
    for(let i=0;i<crossBars;i++){
      const offset=((i+.5)/crossBars-.5)*insideDepth
      bar(steel,x,y-.027,z+offset,insideWidth,.054,.035)
    }
  }
}
