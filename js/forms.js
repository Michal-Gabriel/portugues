/* Odmiana: z hasła do wszystkich form, w których może wystąpić w zdaniu.
 *
 * Służy do dwóch rzeczy: podpowiedzi po kliknięciu słowa w zdaniu („fala” to
 * „falar”) i pomiaru, jaką część prawdziwych tekstów kurs pokrywa. Druga osoba
 * (tu, vós) jest pominięta, bo w Brazylii na co dzień się jej nie używa. */

import { bare } from './text.js';

const f = s => s.split(/\s+/);

const IRREGULAR = {
  ser: f('sou é somos são era éramos eram fui foi fomos foram seja sejam sejamos fosse fossem for forem sendo sido serei será seremos serão seria seriam'),
  estar: f('estou está estamos estão tô tá tão estava estávamos estavam estive esteve estivemos estiveram esteja estejam estivesse estivessem estiver estiverem estando estado estarei estará estaremos estarão estaria estariam'),
  ter: f('tenho tem temos têm tinha tínhamos tinham tive teve tivemos tiveram tenha tenham tivesse tivessem tiver tiverem tendo tido terei terá teremos terão teria teriam'),
  haver: f('há havia haviam houve haja houvesse houver havendo haverá haveria hei'),
  querer: f('quero quer queremos querem queria queriam quis quisemos quiseram queira queiram quisesse quiser quiserem querendo querido'),
  poder: f('posso pode podemos podem podia podiam pude pôde pudemos puderam possa possam possamos pudesse puder puderem podendo poderá poderia poderiam poderíamos'),
  fazer: f('faço faz fazemos fazem fazia faziam fiz fez fizemos fizeram faça façam façamos fizesse fizer fizerem fazendo feito feita farei fará faremos farão faria fariam'),
  ir: f('vou vai vamos vão ia iam íamos fui foi fomos foram vá indo ido irei irá iremos irão iria iriam'),
  vir: f('venho vem vimos vêm vinha vinham vim veio viemos vieram venha venham viesse vier vindo virá viria'),
  dizer: f('digo diz dizemos dizem dizia disse dissemos disseram diga digam dissesse disser dizendo dito direi dirá diria'),
  saber: f('sei sabe sabemos sabem sabia sabiam soube souberam saiba saibam soubesse souber sabendo sabido saberá saberia'),
  ver: f('vejo vê vemos veem vêem via viam vi viu viram veja vejam visse vir vendo visto vista verá veremos'),
  dar: f('dou dá damos dão dava davam dei deu demos deram dê deem desse der dando dado dada darei dará daria'),
  trazer: f('trago traz trazemos trazem trazia trouxe trouxemos trouxeram traga tragam trouxesse trouxer trazendo trazido trará'),
  sair: f('saio sai saímos saem saía saiu saí saíram saia saiam saísse saindo saído sairá'),
  cair: f('caio cai caímos caem caía caiu caí caíram caia caiam caindo caído'),
  ouvir: f('ouço ouve ouvimos ouvem ouvia ouvi ouviu ouviram ouça ouçam ouvindo ouvido'),
  pedir: f('peço pede pedimos pedem pedia pedi pediu pediram peça peçam pedindo pedido'),
  medir: f('meço mede medimos medem medi mediu meça medindo medido'),
  ler: f('leio lê lemos leem lia li leu leram leia leiam lendo lido lida'),
  perder: f('perco perde perdemos perdem perdia perdi perdeu perderam perca percam perdendo perdido perdida'),
  dormir: f('durmo dorme dormimos dormem dormia dormi dormiu dormiram durma durmam dormindo dormido'),
  sentir: f('sinto sente sentimos sentem sentia senti sentiu sentiram sinta sintam sentindo sentido'),
  servir: f('sirvo serve servimos servem servi serviu serviram sirva sirvam servindo servido'),
  vestir: f('visto veste vestimos vestem vesti vestiu vista vistam vestindo vestido'),
  seguir: f('sigo segue seguimos seguem seguia segui seguiu seguiram siga sigam seguindo seguido'),
  conseguir: f('consigo consegue conseguimos conseguem conseguia consegui conseguiu conseguiram consiga consigam conseguindo conseguido'),
  descobrir: f('descubro descobre descobrimos descobrem descobri descobriu descobriram descubra descobrindo descoberto'),
  abrir: f('abro abre abrimos abrem abria abri abriu abriram abra abram abrindo aberto aberta'),
  subir: f('subo sobe subimos sobem subia subi subiu subiram suba subam subindo subido'),
  fugir: f('fujo foge fugimos fogem fugia fugi fugiu fugiram fuja fujam fugindo fugido'),
  construir: f('construo constrói construímos constroem construiu construíram construa construindo construído'),
  destruir: f('destruo destrói destruímos destroem destruiu destruíram destrua destruindo destruído'),
  rir: f('rio ri rimos riem ria riu riram rindo'),
  sorrir: f('sorrio sorri sorrimos sorriem sorria sorriu sorriram sorrindo'),
  manter: f('mantenho mantém mantemos mantêm mantinha mantive manteve mantenha mantendo mantido'),
  valer: f('valho vale valemos valem valia valeu valeram valha valendo'),
  escrever: f('escrevo escreve escrevemos escrevem escrevia escrevi escreveu escreveram escreva escrevam escrevendo escrito escrita'),
  proibir: f('proíbo proíbe proibimos proíbem proibi proibiu proibiram proíba proibindo proibido proibida'),
  pagar: f('pago paga pagamos pagam pagava paguei pagou pagaram pague paguem pagando'),
  ganhar: f('ganho ganha ganhamos ganham ganhava ganhei ganhou ganharam ganhe ganhem ganhando'),
  odiar: f('odeio odeia odiamos odeiam odiava odiei odiou odeie odiando odiado'),
  mentir: f('minto mente mentimos mentem mentia menti mentiu mentiram minta mintam mentindo mentido'),
  gastar: f('gasto gasta gastamos gastam gastava gastei gastou gastaram gaste gastem gastando'),
};

/* Czasowniki rozpoznajemy po liście, bo „lugar” i „mar” też kończą się na -ar. */
const NOT_VERBS = new Set(['lugar', 'mar', 'ar', 'par', 'celular', 'andar', 'jantar', 'açúcar',
  'melhor', 'pior', 'maior', 'menor', 'mulher', 'colher', 'qualquer', 'flor', 'cor', 'dor', 'amor',
  'calor', 'valor', 'motor', 'senhor', 'professor', 'computador', 'por favor']);

export function isVerb(entry) {
  const w = bare(entry);
  if (w !== entry) return false;
  return /(ar|er|ir)$/.test(w) && !NOT_VERBS.has(w) && !/\s/.test(w);
}

function regular(inf) {
  const stem = inf.slice(0, -2);
  const c = inf.slice(-2);
  const out = [];
  const add = (st, ends) => ends.forEach(e => out.push(st + e));
  if (c === 'ar') {
    /* -car, -gar, -çar zmieniają zapis przed e, żeby zachować brzmienie. */
    const soft = stem.replace(/c$/, 'qu').replace(/g$/, 'gu').replace(/ç$/, 'c');
    add(stem, f('o a amos am ava ávamos avam ou aram asse assem arem armos ando ado ada ados adas arei ará aremos arão aria ariam'));
    add(soft, f('ei e em emos'));
  } else {
    const hard = stem.replace(/c$/, 'ç').replace(/gu$/, 'g').replace(/g$/, m => (c === 'ar' ? m : 'j'));
    add(hard, f('o a am amos'));
    add(stem, f('e em ia íamos iam i iu íram endo indo ido ida idos idas'));
    if (c === 'er') add(stem, f('emos eu eram esse essem erem erei erá eremos erão eria eriam'));
    else add(stem, f('imos iram isse issem irem irei irá iremos irão iria iriam'));
  }
  return out;
}

const CONTRACTED = {
  por: f('pelo pela pelos pelas'),
  de: f('do da dos das deste desta destes destas desse dessa desses dessas disso disto daquele daquela daqueles daquelas daqui daí dali'),
  em: f('no na nos nas num numa neste nesta nestes nestas nesse nessa nesses nessas nisso nisto naquele naquela naqueles naquelas nele nela neles nelas'),
  ele: f('nele lo'),
  ela: f('nela la'),
  dele: f('deles'),
  dela: f('delas'),
  eu: f('mim comigo'),
  'nós': f('nos conosco'),
  te: f('ti contigo'),
  lhe: f('lhes'),
  um: f('uma uns umas'),
  dois: f('duas'),
  bom: f('boa bons boas'),
  mau: f('má maus más'),
  meu: f('minha meus minhas'),
  seu: f('sua seus suas'),
  todo: f('toda todos todas'),
  algum: f('alguma alguns algumas'),
  nenhum: f('nenhuma'),
  este: f('esta estes estas isto'),
  esse: f('essa esses essas'),
  aquele: f('aquela aqueles aquelas aquilo àquele àquela'),
  para: f('pra pro pras pros'),
  ruim: f('ruins'),
  qual: f('quais'),
  qualquer: f('quaisquer'),
  tal: f('tais'),
  desculpe: f('desculpa desculpem desculpas'),
  obrigado: f('obrigada'),
  'a mão': f('mãos'),
  'o pão': f('pães'),
  'o irmão': f('irmãos'),
  'o cidadão': f('cidadãos'),
  'a irmã': f('irmãs'),
  'o português': f('portuguesa'),
  'o avô': f('avós'),
};

function plural(w) {
  if (/ão$/.test(w)) return w.slice(0, -2) + 'ões';
  if (/m$/.test(w)) return w.slice(0, -1) + 'ns';
  if (/(r|z)$/.test(w)) return w + 'es';
  if (/ês$/.test(w)) return w.slice(0, -2) + 'eses';
  if (/s$/.test(w)) return w;
  if (/al$/.test(w)) return w.slice(0, -2) + 'ais';
  if (/el$/.test(w)) return w.slice(0, -2) + (/[áéíóúâêô]/.test(w) ? 'eis' : 'éis');
  if (/ol$/.test(w)) return w.slice(0, -2) + 'óis';
  if (/ul$/.test(w)) return w.slice(0, -2) + 'uis';
  if (/il$/.test(w)) return w.slice(0, -2) + (/[áéíóúâêô]/.test(w) ? 'eis' : 'is');
  return w + 's';
}

const INVARIANT = new Set(['não', 'sim', 'e', 'que', 'se', 'me', 'te', 'lhe', 'como', 'muito', 'tudo',
  'oi', 'olá', 'tchau', 'bem', 'aqui', 'com', 'isso', 'também', 'mas', 'só', 'agora', 'hoje', 'mais',
  'menos', 'para', 'ou', 'porque', 'por que', 'já', 'ainda', 'em', 'sem', 'onde', 'quando', 'lá', 'ali',
  'perto', 'longe', 'até', 'devagar', 'dois', 'três', 'seis', 'dez', 'cem', 'mil', 'cinco', 'quatro',
  'sete', 'oito', 'nove', 'vinte', 'zero', 'cada', 'ontem', 'amanhã', 'cedo', 'sempre', 'nunca',
  'depois', 'antes', 'logo', 'enquanto', 'nada', 'algo', 'cadê', 'né', 'mal', 'sobre', 'entre',
  'contra', 'desde', 'durante', 'dentro', 'fora', 'atrás', 'então', 'assim', 'aí', 'talvez', 'quase',
  'apenas', 'tão', 'alguém', 'ninguém', 'de', 'a gente', 'demais', 'bastante', 'aliás', 'afinal',
  'senão', 'embora', 'parabéns', 'Deus', 'quem', 'eu', 'por', 'nem', 'alô', 'simples', 'nós', 'o que', 'haver']);

export function formsOf(entry) {
  const w = bare(entry).toLowerCase();
  const out = new Set([w]);
  (CONTRACTED[entry] || []).forEach(x => out.add(x));
  if (isVerb(entry)) {
    if (IRREGULAR[w]) IRREGULAR[w].forEach(x => out.add(x));
    if (!IRREGULAR[w] || ['pagar', 'ganhar', 'gastar'].includes(w)) regular(w).forEach(x => out.add(x));
    return [...out];
  }
  if (INVARIANT.has(entry) || /\s/.test(w) || /mente$/.test(w)) {
    if (entry === 'muito') f('muita muitos muitas').forEach(x => out.add(x));
    return [...out];
  }
  if (!/^(pão|mão|irmão|irmã|avô)$/.test(w)) out.add(plural(w));
  /* Przymiotniki stoją w kursie bez rodzajnika i w rodzaju męskim. */
  if (bare(entry) === entry) {
    if (/o$/.test(w) && !/ão$/.test(w)) { out.add(w.slice(0, -1) + 'a'); out.add(w.slice(0, -1) + 'as'); }
  }
  return [...out];
}

/* forma -> lista haseł, w kolejności kursu */
export function buildFormIndex(words) {
  const map = new Map();
  for (const w of words) {
    for (const form of formsOf(w.pt)) {
      if (!map.has(form)) map.set(form, []);
      const list = map.get(form);
      if (!list.includes(w)) list.push(w);
    }
  }
  return map;
}
