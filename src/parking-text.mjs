export function parseParking(text){
  const input=String(text??'').normalize('NFKC').toUpperCase().replace(/[–—−]/g,'-').trim();
  const match=/(?:^|[^A-Z0-9])((?:B[1-9][0-9]?|[1-9][0-9]?F))[ \t]*(?:층)?[\s·/,-]+([A-Z]{1,2})\s*[- ]?\s*(\d{1,3})(?![A-Z0-9])/.exec(input);
  if(!match)return null;
  return match[1]+' '+match[2]+'-'+match[3];
}
export function stableParking(previous, current){
  return current&&current===previous?current:null;
}
