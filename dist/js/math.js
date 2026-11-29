import { GAME } from './config.js?v=p425';

// Target share of direct questions, not the conditional draw probability.
function directRate(s){return s<20?0:s<50?.10:s<100?.20:s<150?.25:.30;}
function questionFormat(s,previousFormat,random=Math.random){
 const p=directRate(s);
 // A forced choice after direct input keeps the long-run fraction at p.
 return p&&previousFormat!=='direct'&&random()<p/(1-p)?'direct':'choice';
}
// Negative results start gently, then approach an even split after streak 150.
function subtractionNegativeRate(s){return s<30?0:s<50?.05:s<100?.15:s<150?.25:.5-.25*Math.exp(-(s-150)/150);}
function subtractionNegativeRange(s){
 const [lo,hi,blo,bhi]=exactRange('subtraction',s);
 if(s>=150)return [lo,hi,blo,bhi];
 const fraction=Math.max(0,Math.min(100,Math.round(100*(.15+.85*(s-30)/120))));
 return [lo,lo+(hi-lo)*BigInt(fraction)/100n,blo,bhi];
}
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
// Continuous bounds: no random jumps back to a previous tier.
// Each row is [streak, minimum large operand, maximum large operand,
// minimum small operand, maximum small operand, minimum sum, maximum sum].
// These are initial playtest tuning values, not a measured difficulty scale.
const difficultyTiers=GAME.additionTiers.map(([min,a0,a1,b0,b1,minSum,maxSum])=>({min,a0,a1,b0,b1,minSum,maxSum}));
function lastAtOrBelow(items,score){
 let i=items.length-1;
 while(i>0&&score<items[i].min)i--;
 return i;
}
function randomInt([min,max]){return min+Math.floor(Math.random()*(max-min+1))}
function difficultyFor(s){
 const i=lastAtOrBelow(difficultyTiers,s),a=difficultyTiers[i],b=difficultyTiers[Math.min(i+1,difficultyTiers.length-1)];
 const t=a===b?0:(s-a.min)/(b.min-a.min);
 const mix=k=>Math.round(a[k]+(b[k]-a[k])*t);
 return {a:[mix('a0'),mix('a1')],b:[mix('b0'),mix('b1')],minSum:mix('minSum'),maxSum:mix('maxSum'),avoidRound:s>=45};
}
function validPair(a,b,tier,previous){
 const sum=a+b;
 return sum>=tier.minSum&&sum<=tier.maxSum
  && !(tier.avoidRound&&(a%10===0||b%10===0))
  && !((a===previous.a&&b===previous.b)||(a===previous.b&&b===previous.a));
}
function choosePair(tier,previous){
 for(let attempt=0;attempt<64;attempt++){
  const a=randomInt(tier.a),b=randomInt(tier.b);
  if(validPair(a,b,tier,previous))return [a,b];
 }
 for(let a=tier.a[0];a<=tier.a[1];a++){
  for(let b=tier.b[0];b<=tier.b[1];b++){
   if(validPair(a,b,tier,previous))return [a,b];
  }
 }
 throw new Error('Difficulty range has no valid question');
}
// Addition distractors use exact arithmetic at every size. Never reveal
// the correct choice through a fixed rank, symmetric pair, or a lone matching
// units digit when plausible same-units alternatives exist on both sides.
function additionChoices(a,b,s,random=Math.random){
 const n=a+b,largest=a>b?a:b;
 const valid=v=>v>largest;
 const matching=s>=50||(s>=30&&random()<(s-30)/20);
 const choose=pool=>shuffle([...pool]).slice(0,2);
 if(matching){
  const candidates=new Set();
  // Place-value / carry mistakes. Prefer nearby places, but allow larger
  // mistakes as operand length increases. No arbitrary upper score cap.
  const places=n.toString().length;
  const high=Math.max(1,places-2);
  for(let k=1;k<=high;k++){
   const p=10n**BigInt(k);
   for(const d of [-2n,-1n,1n,2n]){
    const v=n+d*p;
    if(valid(v)&&v<=n+n/2n)candidates.add(v);
   }
  }
  const below=[...candidates].filter(v=>v<n),above=[...candidates].filter(v=>v>n);
  if(below.length&&above.length){
   // Choose from both-sided and same-sided pairs where possible, without
   // forcing the correct answer to be the middle value.
   const patterns=[['cross',below,above]];
   if(below.length>=2)patterns.push(['same',below,below]);
   if(above.length>=2)patterns.push(['same',above,above]);
   const [kind,left,right]=patterns[Math.floor(random()*patterns.length)];
   const pair=kind==='cross'?[shuffle([...left])[0],shuffle([...right])[0]]:choose(left);
   return shuffle([n,...pair]);
  }
  // When the smaller operand is under 11, a below-sum same-units
  // distractor would be at or below the larger operand. Retain a plausible
  // same-units alternative rather than making the units digit unique.
  const alternatives=[...candidates];
  if(!alternatives.length&&n>=16n)alternatives.push(n+10n);
  if(alternatives.length){
   const near=shuffle([-4n,-3n,-2n,-1n,1n,2n,3n,4n].map(d=>n+d).filter(valid));
   return shuffle([n,shuffle(alternatives)[0],near[0]]);
  }
 }
 // Early questions retain simple nearby alternatives.
 const pool=new Set();
 for(const d of [-4n,-3n,-2n,-1n,1n,2n,3n,4n])if(s<30?n+d>=0n:valid(n+d))pool.add(n+d);
 return shuffle([n,...choose(pool)]);
}
function answerChoices(a,b,s){return additionChoices(BigInt(a),BigInt(b),s).map(Number);}
// P3.3: independent arithmetic curves, using exact integer math for large values.
// Rows: streak, first operand (min/max), second operand (min/max).
// Subtraction generates the difference and subtrahend; division generates quotient and divisor.

function exactRange(type,s){
 const rows=GAME.curve,last=rows.at(-1);let lo,hi;
 if(s<=last[0]){const j=rows.findIndex(r=>r[0]>=s);hi=rows[Math.max(0,j)];lo=rows[Math.max(0,j-1)];}
 else {const k=Math.floor(Math.log2(s/last[0])),at=last[0]*2**k,fac=10n**BigInt(k);const anchor=(i,t,f)=>i===0?last.slice(1).map(BigInt):[100n*f,1000n*f-1n,100n*f,1000n*f-1n];lo=[at,...anchor(k,at,fac)];hi=[at*2,...anchor(k+1,at*2,fac*10n)];}
 const num=BigInt(Math.max(0,s-lo[0])),den=BigInt(Math.max(1,hi[0]-lo[0]));
 return lo.slice(1).map((v,i)=>BigInt(v)+(BigInt(hi[i+1])-BigInt(v))*num/den);
}
function randomBig(lo,hi){const span=hi-lo+1n;const chunks=Math.ceil(span.toString().length/7);let x=0n;for(let i=0;i<chunks;i++)x=x*10000000n+BigInt(Math.floor(Math.random()*10000000));return lo+x%span;}
function bigOperand(lo,hi,s){let n=randomBig(lo,hi);if(s>=50&&n%10n===0n&&lo!==hi)n=n<hi?n+1n:n-1n;return n;}
// Candidate errors include subtracting each column without borrowing and
// nearby place-value mistakes. Keep all choices exact, unique and plausible.
function subtractionChoices(a,b,n,s){
 // Before negatives are introduced, retain the existing positive-only choices.
 const signed=s>=30,limit=(a>b?a:b)+4n;
 const valid=v=>v!==n&&(signed?(v>=-limit&&v<=limit):(v>=0n&&v<=a));
 let x=a,y=b,place=1n,noBorrow=0n;
 while(x||y){const da=x%10n,db=y%10n;noBorrow+=(da>=db?da-db:db-da)*place;x/=10n;y/=10n;place*=10n;}
 const pool=new Set();
 if(valid(noBorrow))pool.add(noBorrow);
 if(signed&&valid(-n))pool.add(-n); // Reversing operand order is a common mistake.
 const magnitude=n<0n?-n:n;
 if(s>=30){for(let p=10n;p<=magnitude*10n;p*=10n){for(const d of [-2n,-1n,1n,2n]){const v=n+d*p;if(valid(v))pool.add(v)}if(p.toString().length>magnitude.toString().length)break;}}
 for(const d of [-4n,-3n,-2n,-1n,1n,2n,3n,4n]){const v=n+d;if(valid(v))pool.add(v)}
 const sameSign=v=>n<0n?v<0n:n>0n?v>0n:v>=0n;
 // A correct answer is never the sole option with its sign.
 const same=shuffle([...pool].filter(sameSign));
 for(let d=1n;same.length===0;d++){const v=n<0n?n-d:n+d;if(v!==n)same.push(v);}
 const first=same[0],remaining=shuffle([...pool].filter(v=>v!==first));
 for(let d=1n;remaining.length===0;d++){const v=n<0n?n-d:n+d;if(v!==n&&v!==first)remaining.push(v);}
 return shuffle([n,first,remaining[0]]);
}
// Mix neighboring-factor mistakes and place-value alternatives. Avoid a
// uniquely matching parity, and at larger products avoid a unique units digit.
function multiplicationChoices(a,b,s){
 const n=a*b,limit=n+n/2n+10n,pool=new Set();
 const add=v=>{if(v>=0n&&v!==n&&v<=limit)pool.add(v)};
 for(const v of [(a+1n)*b,(a-1n)*b,a*(b+1n),a*(b-1n)])add(v);
 for(const d of [-4n,-3n,-2n,-1n,1n,2n,3n,4n])add(n+d);
 if(n>=20n){for(let p=10n;p<=n;p*=10n){for(const d of [-1n,1n])add(n+d*p);}}
 // When nearby common multiples exist, include them in the candidate pool.
 const gcd=(x,y)=>{while(y){[x,y]=[y,x%y]}return x},step=a/gcd(a,b)*b;
 if(step<=n/2n){add(n-step);add(n+step);}
 const distance=v=>v>n?v-n:n-v;
 const same=shuffle([...pool].filter(v=>n>=20n?v%10n===n%10n:v%2n===n%2n&&distance(v)<=2n));
 // The upper bound always admits a same-parity or same-units alternative.
 if(!same.length)add(n>=20n?n+10n:n+2n);
 const first=same[0]??(n>=20n?n+10n:n+2n),nearLimit=(a>b?a:b)>2n?(a>b?a:b):2n,rest=shuffle([...pool].filter(v=>v!==first&&(n>=20n||distance(v)<=nearLimit)));
 for(let d=1n;rest.length===0;d++)if(n+d!==first)rest.push(n+d);
 return shuffle([n,first,rest[0]]);
}
function exactChoices(type,a,b,n,s){
 if(type==='addition')return additionChoices(a,b,s);
 if(type==='subtraction')return subtractionChoices(a,b,n,s);
 if(type==='multiplication')return multiplicationChoices(a,b,s);
 // Nearby quotients, confusing divisor with quotient, and place-value errors.
 const pool=new Set(),limit=n+n/2n+4n;
 const add=v=>{if(v>=0n&&v!==n&&v<=limit)pool.add(v)};
 for(const d of [-3n,-2n,-1n,1n,2n,3n])add(n+d);
 add(b); add(a-b); add(n/10n);
 for(let p=10n;p<=n;p*=10n){add(n-p);add(n+p);}
 const candidates=shuffle([...pool]);
 return shuffle([n,candidates[0],candidates[1]]);
}
function sample(type,s,stress,negativeResult=null){
 const op=({addition:'+',subtraction:'−',multiplication:'×',division:'÷'})[type];
 if(type==='addition'&&s<=300&&!stress){const [a,b]=choosePair(difficultyFor(s),{a:0,b:0});return {a:BigInt(a),b:BigInt(b),n:BigInt(a+b),op,opts:answerChoices(a,b,s).map(BigInt)};}
 const score=stress?999999999:s,wantNegative=type==='subtraction'&&(negativeResult===null?(subtractionNegativeRate(score)>0&&Math.random()<subtractionNegativeRate(score)):negativeResult);
 const range=wantNegative?subtractionNegativeRange(score):exactRange(type,score);let a=bigOperand(range[0],range[1],s),b=bigOperand(range[2],range[3],s),n;
 if(type==='subtraction'){n=wantNegative?-a:a;if(wantNegative){const difference=a;a=b;b+=difference;}else a+=b;}else if(type==='division'){n=a;a*=b;}else n=type==='addition'?a+b:a*b;
 return {a,b,n,op,opts:exactChoices(type,a,b,n,stress?999999999:s)};
}

function resultFor(type,a,b){switch(type){case 'addition':return a+b;case 'subtraction':return a-b;case 'multiplication':return a*b;case 'division':if(b===0n||a%b!==0n)throw Error('Non-exact division');return a/b;default:throw Error('Unknown game');}}
function toQuestion(q){return {a:q.a,b:q.b,options:q.opts};}
function serializeQuestion(q){return {a:String(q.a),b:String(q.b),options:q.options.map(String),format:q.format||'choice',draft:q.draft||''};}
function parseQuestion(q,type=GAME.id){try{
 if(!q||!Array.isArray(q.options)||q.options.length!==3)return null;
 const parse=(v,signed=false)=>{if(typeof v==='number'&&!Number.isSafeInteger(v))throw Error();const text=String(v);if(!(signed?/^-?[0-9]{1,100}$/:/^[0-9]{1,100}$/).test(text))throw Error();return BigInt(text);};
 const a=parse(q.a),b=parse(q.b),options=q.options.map(v=>parse(v,type==='subtraction'));
 if(a<1n||b<1n||new Set(options).size!==3||!options.includes(resultFor(type,a,b)))return null;
 const draft=typeof q.draft==='string'&&(type==='subtraction'?/^-?[0-9]{0,100}$/:/^[0-9]{0,100}$/).test(q.draft)?q.draft:'';
 return {a,b,options,format:q.format==='direct'?'direct':'choice',draft};
 }catch{return null;}}



export { questionFormat, subtractionNegativeRate, subtractionNegativeRange, lastAtOrBelow, difficultyFor, validPair, choosePair, additionChoices, answerChoices, subtractionChoices, multiplicationChoices, exactRange, exactChoices, sample, resultFor, toQuestion, serializeQuestion, parseQuestion };
