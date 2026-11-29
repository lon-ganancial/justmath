// Launcher metadata and the playable game configurations.
// Launcher metadata is deliberately separate from the gameplay configuration.
// Starting palettes are taken from the approved P3.3 visual identity lab.
const GAME_CATALOG = Object.freeze([
  {id:'addition',name:'Addition',operator:'+',playable:true,colors:['#4c42c3','#6452d6','#8976e7'],shape:'circle'},
  {id:'subtraction',name:'Subtraction',operator:'−',playable:true,colors:['#98404d','#bf535b','#e38b82'],shape:'triangle'},
  {id:'multiplication',name:'Multiplication',operator:'×',playable:true,colors:['#195b45','#25896f','#64c69d'],shape:'diamond'},
  {id:'division',name:'Division',operator:'\u00f7',playable:true,colors:['#916719','#c09b36','#e6c46d'],shape:'hexagon'}
].map(entry=>Object.freeze({...entry,colors:Object.freeze(entry.colors)})));
// Game-specific data; shared engine owns the lifecycle.
const ADDITION = Object.freeze({id:'addition',name:'Addition',operator:'+',storagePrefix:'addition.arcade.',curve:[[300,200,999,100,999]],visual:null,additionTiers:[
 [0,1,4,1,4,2,8], [10,1,5,1,5,3,9],
 [20,2,7,1,6,5,11], [30,3,9,2,8,7,15],
 [40,5,14,3,9,10,22], [50,11,25,4,9,16,34],
 [75,25,79,5,9,32,88], [100,24,65,12,32,40,97],
 [150,35,99,25,89,75,188], [200,100,499,35,99,150,598],
 [300,200,999,100,999,380,1998]
]});


// Subtraction keeps the historical curve: difference, then subtrahend.
const SUBTRACTION = Object.freeze({id:'subtraction',name:'Subtraction',operator:'\u2212',storagePrefix:'subtraction.arcade.',
 curve:[[0,1,3,1,3],[10,1,4,1,5],[20,2,6,1,6],[30,3,8,2,8],[50,5,14,4,9],[75,10,49,5,19],[100,15,65,10,32],[150,25,99,20,89],[200,50,399,25,99],[300,100,999,100,999]],
 visual:{name:'Subtraction',colors:[['#98404d','#bf535b','#e38b82'],['#95602c','#c88b45','#edb974'],['#77345e','#9b527d','#d28cb1'],['#41346f','#665093','#9a82c1'],['#321a32','#422332','#71415a']],geometry:[[95,125,50,50,0,1],[100,148,42,40,-12,1],[105,142,27,25,25,1],[100,150,12,10,40,1],[100,145,0,0,20,1]]}});
// Reference curve and visual stages for multiplication facts and larger factors.
const MULTIPLICATION = Object.freeze({id:'multiplication',name:'Multiplication',operator:'\u00d7',storagePrefix:'multiplication.arcade.',
 curve:[[0,1,3,1,3],[10,1,4,1,4],[20,2,5,1,5],[30,2,6,2,6],[50,3,9,2,9],[75,4,12,3,12],[100,6,15,4,12],[150,9,22,5,12],[200,12,29,6,15],[300,15,39,8,19],[600,25,79,12,49],[1200,50,99,25,79],[2400,100,999,100,999]],
 visual:{name:'Multiplication',colors:[['#195b45','#25896f','#64c69d'],['#156579','#279ba8','#74c8ca'],['#244286','#3963b9','#7f9ee5'],['#593481','#8652bb','#ba8ee1'],['#151e3b','#202f59','#435b91']],geometry:[[75,100,19,19,45,1],[102,132,15,15,45,1],[108,148,10,10,30,1.2],[110,146,5,5,65,1],[105,145,0,0,45,1]]}});
// Historical Division curve describes quotient and nonzero divisor.
const DIVISION = Object.freeze({id:'division',name:'Division',operator:'\u00f7',storagePrefix:'division.arcade.',
 curve:[[0,1,3,1,3],[10,1,4,2,4],[20,2,5,2,5],[30,2,6,2,6],[50,3,9,2,9],[75,4,12,3,12],[100,5,15,4,12],[150,8,20,5,12],[200,10,25,6,15],[300,12,39,8,19],[600,20,79,12,49],[1200,40,99,25,79],[2400,100,999,100,999]],
 visual:{name:'Division',colors:[['#916719','#c09b36','#e6c46d'],['#823c25','#b96539','#e7a272'],['#742b48','#a73f5e','#d77d97'],['#46397d','#6557a3','#9d94d8'],['#242a32','#343c48','#697989']],geometry:[[82,110,50,50,0,1],[105,145,46,46,20,1.4],[105,145,36,36,35,1.2],[105,145,18,18,15,1],[105,145,0,0,0,1]]}});
const GAMES=Object.freeze({addition:ADDITION,subtraction:SUBTRACTION,multiplication:MULTIPLICATION,division:DIVISION});
let GAME=ADDITION;
function selectGame(id){if(!GAMES[id])throw Error('Game is not playable');GAME=GAMES[id];return GAME;}
export { GAME_CATALOG, GAMES, GAME, selectGame };
