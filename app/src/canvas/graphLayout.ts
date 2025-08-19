export function defaultPlacement(i:number){
  const col = i % 5, row = Math.floor(i/5);
  return { x: 100 + col*320, y: 80 + row*220 };
}