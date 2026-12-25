// All game coordinates remain in the original 1600 x 900 space.
export function boardFit(width,height,insets,phone){
  const {left,right,top,bottom}=insets;
  const w=Math.max(1,width-left-right),h=Math.max(1,height-top-bottom);
  const rotated=phone && h>w;
  const scale=Math.min((rotated?h:w)/1600,(rotated?w:h)/900);
  return {rotated,scale,x:left+w/2,y:top+h/2};
}
export function boardPoint(rect,scale,rotated,x,y){
  return rotated?[(y-rect.top)/scale,(rect.right-x)/scale]:[(x-rect.left)/scale,(y-rect.top)/scale];
}
