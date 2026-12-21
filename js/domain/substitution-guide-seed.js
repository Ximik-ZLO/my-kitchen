import {sameRevision} from './revision.js?v=2.1.0';
// Curated cooking suggestions, reviewed against the current recipe text,
// not tested by cooking. Exact revision prevents stale advice after editing.
// Local supplement contains only generic ingredient definitions, no user data.
const sgRevision='2026-12-06 21:18:56.199664+00';
const sgExtra=[
 {id:'chicken_thigh_boneless',name:'Филе куриного бедра без кожи и кости',aliases:['филе бедра курицы']},
 {id:'turkey_mince',name:'Фарш индейки',aliases:['фарш из индейки']},
 {id:'ghee',name:'Топлёное масло',aliases:['гхи']},
 {id:'baking_margarine',name:'Маргарин для выпечки 80% жирности',aliases:[]}
];
const sgThigh=['chicken_fillet','chicken_thigh_boneless',1,1,'Вместо грудки — филе бедра без кожи и кости.','Возьмите столько же по весу, нарежьте кусочками указанного размера. Время может отличаться; проверяйте готовность птицы в центре куска.', ['Не использовать бедро с костью вместо указанного веса филе.']];
const sgTurkey=['chicken_mince','turkey_mince',1,1,'Фарш индейки вместо куриного.','Возьмите столько же фарша; формируйте изделия прежнего размера и доведите птицу до полной готовности в центре.',[]];
const sgTomato=['passata','tomato',1,1,'Свежие спелые помидоры для томатной подливы.','Снимите кожицу при желании, измельчите и уварите отдельно до консистенции пассаты. Взвесьте нужное количество уже протёртой массы; воду добавляйте постепенно.', ['Не добавлять сырые водянистые помидоры сразу в полном объёме вместо густой пассаты.']];
const sgHerbs=['dried_herbs','italian_herbs',1,1,'Вместо сухих трав — смесь итальянских трав.','Добавьте в том же шаге; используйте смесь без добавленной соли и острого перца.',[]];
const sgGhee=['butter','ghee',1,1,'Для вкуса каши вместо обычного сливочного масла.','Добавьте то же количество по весу, вкус будет немного насыщеннее.', ['Это молочный продукт, не замена при исключении молочного.']];
const sgRows={
 'bulgur-champignons-multicooker':[sgThigh,sgHerbs],
 'cabbage-potato-sausage-stew':[['tomato_paste','passata',1,3,'Если нет томатной пасты.','Возьмите примерно втрое больше густой пассаты по массе. Добавляйте часть воды постепенно: пассата сама содержит жидкость. Вкус будет мягче.',[]]],
 'caesar':[['sour_cream','sour_cream_15',1,1,'Для заправки.','Смешайте обычную сметану 15% с майонезом и приправой по исходному шагу.',[]],sgThigh],
 'chicken-cheese-pasta':[['cream_10','cream_10_15',1,1,'Для сырного соуса.','Возьмите несладкие питьевые сливки 10–15% в том же объёме; соус может стать гуще.',[]],sgThigh,sgHerbs],
 'chicken-meatballs-sour-cream':[sgTurkey,sgHerbs],
 'chicken-mince-pasta-nests':[sgTurkey,sgTomato],
 'chicken-mushroom-cream':[['cream_10_15','cream_10',1,1,'Для сливочной подливы.','Влейте несладкие сливки 10% вместо 10–15%; густота может немного отличаться.',[]],sgThigh,sgHerbs],
 'chicken-noodle-soup':[sgThigh],
 'chicken-potato-stew':[sgThigh,sgHerbs],
 'chicken-tomato-gravy':[sgThigh,sgHerbs],
 'honey-mustard-chicken-potatoes':[sgThigh],
 'millet-milk-porridge':[sgGhee],
 'rice-milk-porridge':[sgGhee],
 'oreshki':[['butter','baking_margarine',1,1,'Для песочного теста, если нет сливочного масла.','Используйте маргарин именно для выпечки с близкой жирностью; консистенция и вкус будут отличаться. Муку добавляйте постепенно.', ['Не использовать мягкий низкожирный спред.']]],
 'pasta-minced-passata':[sgTomato,['mince_unspecified','chicken_mince',1,1,'Для томатного мясного соуса.','Возьмите столько же куриного фарша. Разбейте комочки при обжаривании и убедитесь в полной готовности птицы.',[]],['italian_herbs','dried_herbs',1,1,'Вместо итальянской смеси.','Используйте несолёную смесь сушёных трав без острого перца; аромат изменится.',[]]],
 'shuba-microwave':[['mayonnaise','sour_cream_15',1,1,'Для более лёгкой по консистенции заправки между слоями.','Используйте густую обычную сметану 15%; наносите тонким слоем. Вкус будет менее выраженным, салат может быть более влажным.',[]]],
 'zucchini-rice':[sgThigh]
};
export function supplementRecipeSubstitutions(recipe,detail,data){const server=Array.isArray(data?.substitutions)?data.substitutions:[],registry=Array.isArray(data?.ingredients)?data.ingredients:[],known=new Set(registry.filter(i=>i&&typeof i.id==='string').map(i=>i.id));if(!sameRevision(detail.recipeVersion,sgRevision)||!Object.hasOwn(sgRows,recipe.id))return data;
 const items=[...registry.filter(i=>i&&typeof i.id==='string'),...sgExtra.filter(i=>!known.has(i.id))];const ids=new Set(items.map(i=>i.id)),pairs=new Set(server.filter(x=>x&&typeof x==='object').map(x=>x.original_id+'\0'+x.replacement_id));const rules=sgRows[recipe.id].filter(([a,b])=>ids.has(a)&&ids.has(b)&&!pairs.has(a+'\0'+b)).map(([a,b,from,to,context,instructions,exclusions])=>({id:'guide-'+recipe.id+'-'+a+'-'+b,recipe_id:recipe.id,original_id:a,replacement_id:b,level:2,reviewed:true,source_note:'Вариант по составу рецепта; без пробной готовки.',rule:{version:1,recipe_revision:sgRevision,applies_to:'all_occurrences',ratio:{from,to,unit:'same'},context,instructions,exclusions}}));
 return {...data,ingredients:items,substitutions:[...server,...rules]};
}
