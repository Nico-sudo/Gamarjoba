// Georgian national system of romanisation (2002): ejectives carry an apostrophe.
const MAP = { ა:'a',ბ:'b',გ:'g',დ:'d',ე:'e',ვ:'v',ზ:'z',თ:'t',ი:'i',კ:"k'",ლ:'l',მ:'m',ნ:'n',ო:'o',პ:"p'",ჟ:'zh',რ:'r',ს:'s',ტ:"t'",უ:'u',ფ:'p',ქ:'k',ღ:'gh',ყ:"q'",შ:'sh',ჩ:'ch',ც:'ts',ძ:'dz',წ:"ts'",ჭ:"ch'",ხ:'kh',ჯ:'j',ჰ:'h' };
export const translit = (ka) => Array.from(ka, (c) => MAP[c] ?? c).join('');
export const isGeorgian = (s) => /[\u10D0-\u10F0]/.test(s) && !/[A-Za-z\u0400-\u04FF]/.test(s);
