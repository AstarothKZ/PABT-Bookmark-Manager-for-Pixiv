"use strict";
// Original English search glosses. Multiple English aliases never merge distinct public tags.
const glosses=new Map(`
風景|landscape|scenery|view
風景画|landscape painting|landscape
景観|landscape|scenery
背景|background|scenery
背景イラスト|background illustration
自然|nature
幻想的|fantastical|fantasy
ファンタジー|fantasy
和風|Japanese style
和服|Japanese clothes|traditional clothing
中国風|Chinese style
水彩|watercolor|watercolour
水彩画|watercolor painting
水墨画|ink wash painting
油絵|oil painting
厚塗り|painterly style|thick painting
アニメ塗り|cel shading|anime coloring
鉛筆|pencil
ドット絵|pixel art
線画|line art
白黒|black and white|monochrome
モノクロ|monochrome|black and white
スケッチ|sketch
らくがき|doodle|sketch
落書き|doodle|sketch
ラフ|rough sketch
練習|practice
習作|study
創作|original creation
オリジナル|original|original character
創作キャラ|original character|oc
一次創作|original work
二次創作|fan art|fanart
ファンアート|fan art|fanart
イラスト|illustration|drawing
插画|illustration
原创|original
插畫|illustration
原創|original
漫画|manga|comic|comics
マンガ|manga|comic|comics
コミック|comic|comics|manga
四コマ|four-panel comic|4koma
4コマ|four-panel comic|4koma
アニメ|anime|animation
アニメーション|animation
うごイラ|ugoira|animation|animated
動くイラスト|animated illustration
ゲーム|game
同人誌|doujinshi|fan book
メイキング|making of|process
講座|tutorial
壁紙|wallpaper
アイコン|icon|avatar
立ち絵|standing portrait|character sprite
集合絵|group picture
キャラクターデザイン|character design
デフォルメ|chibi|stylized
ちびキャラ|chibi
擬人化|personification
擬獣化|animalization
かわいい|cute|kawaii
可愛い|cute|kawaii
かっこいい|cool
綺麗|beautiful|pretty
美しい|beautiful
笑顔|smile|smiling
泣き顔|crying face
涙|tears
横顔|profile|side view
後ろ姿|back view
寝顔|sleeping face
女の子|girl|girls
女子|girl|girls
少女|Young Girl|girl
女性|woman|women
男の子|boy|boys
少年|boy
男性|man|men
男女|man and woman|couple
カップル|couple
家族|family
親子|parent and child
姉妹|sisters
兄弟|brothers
友達|friends
制服|uniform
学生服|school uniform
セーラー服|sailor uniform
着物|kimono
浴衣|yukata
巫女|shrine maiden|miko
メイド|maid
ドレス|dress
ワンピース|one piece|dress
パーカー|hoodie
スーツ|suit
マフラー|scarf
帽子|hat
眼鏡|glasses
メガネ|glasses
黒髪|black hair
白髪|white hair
銀髪|silver hair
金髪|blonde hair|blond hair
青髪|blue hair
赤髪|red hair
茶髪|brown hair
ピンク髪|pink hair
ロングヘア|long hair
ショートヘア|short hair
ツインテール|twin tails|twintails|pigtails
ポニーテール|ponytail
三つ編み|braid|braided hair
青い目|blue eyes
赤目|red eyes
オッドアイ|heterochromia
猫|cat|cats|neko
ネコ|cat|cats|neko
ねこ|cat|cats|neko
猫咪|cat|cats
貓|cat|cats
子猫|kitten|cat
黒猫|black cat
白猫|white cat
猫耳|cat ears|nekomimi
ねこみみ|cat ears|nekomimi
犬|dog|dogs|inu
いぬ|dog|dogs
イヌ|dog|dogs
柴犬|shiba inu|dog
動物|animals|animal
動物イラスト|animal illustration
鳥|bird|birds
カラス|crow|raven
フクロウ|owl
狐|fox|kitsune
キツネ|fox
狐耳|fox ears
獣耳|animal ears|kemonomimi
ケモミミ|animal ears|kemonomimi
尻尾|tail
狼|wolf
オオカミ|wolf
兎|rabbit|bunny
うさぎ|rabbit|bunny
ウサギ|rabbit|bunny
馬|horse
鹿|deer
熊|bear
虎|tiger
魚|fish
金魚|goldfish
鯨|whale
蝶|butterfly
蝶々|butterfly
龍|dragon
竜|dragon
ドラゴン|dragon
獣人|beastfolk|anthro
ケモノ|kemono|furry
天使|angel
悪魔|demon|devil
妖精|fairy
妖怪|yokai|spirit
魔女|witch
魔法|magic
魔法使い|wizard|mage
エルフ|elf|elves
吸血鬼|vampire
人魚|mermaid
翼|wings
羽|feather|wings
角|horns
騎士|knight
剣|sword
刀|katana|sword
日本刀|Japanese sword|katana
武器|weapon
銃|gun
鎧|armor|armour
戦闘|battle|combat
ロボット|robot
メカ|mecha|mechanical
サイバーパンク|cyberpunk
宇宙|space|universe
星|star|stars
星空|starry sky|stars
星座|constellation
天の川|milky way
月|moon
満月|full moon
太陽|sun
空|sky
青空|blue sky
夜空|night sky
雲|clouds|cloud
夕焼け|sunset|evening glow
夕暮れ|dusk|sunset
黄昏|twilight|dusk
朝焼け|sunrise|dawn
夜景|night view|nightscape
朝|morning
昼|daytime
夜|night
光|light
影|shadow
虹|rainbow
風|wind
雨|rain
傘|umbrella
雪|snow
雪景色|snowy landscape
氷|ice
炎|flame|fire
水|water
海|sea|ocean
海辺|seaside|beach
海岸|coast|beach
砂浜|sandy beach
水中|underwater
波|waves
川|river
湖|lake
島|island
山|mountain|mountains
富士山|mount fuji
森|forest|woods
森林|forest
木|tree|trees
花|flower|flowers
花畑|flower field
桜|cherry blossom|sakura
薔薇|rose|roses
向日葵|sunflower
ひまわり|sunflower
紅葉|autumn leaves|maple
春|spring
夏|summer
秋|autumn|fall
冬|winter
街|city|town
都市|city|urban
街並み|cityscape|townscape
建物|building
建築|architecture
部屋|room
学校|school
教室|classroom
図書館|library
神社|shrine
鳥居|torii|shrine gate
城|castle
廃墟|ruins
灯台|lighthouse
駅|station
電車|train
鉄道|railway|railroad
車|car
バイク|motorcycle|bike
自転車|bicycle|bike
飛行機|airplane|plane
船|ship|boat
旅行|travel|trip
日常|everyday life|slice of life
食べ物|food
料理|cooking|food
お菓子|sweets
コーヒー|coffee
音楽|music
ギター|guitar
ピアノ|piano
花火|fireworks
祭り|festival
誕生日|birthday
クリスマス|Christmas
ハロウィン|Halloween
正月|new year
初音ミク|Hatsune Miku|Miku Hatsune
東方|Touhou
東方Project|Touhou Project
原神|Genshin Impact
崩壊:スターレイル|Honkai Star Rail
ブルーアーカイブ|Blue Archive
ブルアカ|Blue Archive
アークナイツ|Arknights
アズールレーン|Azur Lane
ポケモン|Pokemon|Pokémon
ボーカロイド|Vocaloid
ホロライブ|Hololive
にじさんじ|Nijisanji
ウマ娘|Uma Musume
ゼンレスゾーンゼロ|Zenless Zone Zero
裸足|barefoot|bare feet
足裏|soles|soles of feet|feet
足指|toes
裸足裏|bare soles|bare feet|barefoot
足フェチ|foot fetish|feet
おっぱい|breasts
チェンソーマン|Chainsaw Man
蔚蓝档案|Blue Archive
ブルー|Blue
青|blue
グリーン(ポケモン)|Blue (Pokémon)|Blue (Pokemon)
竜華キサキ|Ryuuge Kisaki|Ryuge Kisaki|Kisaki
竜華妃咲|Ryuuge Kisaki|Ryuge Kisaki|Kisaki
龙华妃咲|Ryuuge Kisaki|Ryuge Kisaki|Kisaki
`.trim().split("\n").map(line=>{const [key,...values]=line.trim().split("|");return [key,values];}));

// Isolated world. Keep public tag names as keys and take labels only from Pixiv.
async function readHints(keyword,exact,language="en"){
  const lang=["en","ja","zh"].includes(language)?language:"en";
  function label(value){
    if(typeof value==="string")return value;
    return value?.[language]||(language==="zh"&&(value?.["zh-cn"]||value?.["zh-CN"]))||value?.en;
  }
  if(typeof keyword!=="string" || !keyword.trim() || keyword.length>160)return {error:"options"};
  try{
    if(exact&&(keyword==="."||keyword===".."))return {pairs:[]};
    const url=new URL(exact?"/ajax/search/tags/"+encodeURIComponent(keyword):"/rpc/cps.php","https://www.pixiv.net");
    url.search=new URLSearchParams(exact?{lang}:{keyword,lang}).toString();
    const response=await fetch(url.href,{method:"GET",credentials:"include",cache:"no-store",
      redirect:"error",signal:AbortSignal.timeout(8500),headers:{Accept:"application/json"}});
    if(exact&&response.status===404)return {pairs:[]};
    if(!response.ok)return {error:response.status===429?"rate":"response"};
    const data=await response.json();
    if(data?.error)return {error:"response"};
    const pairs=[];
    function add(tag,label){
      if(typeof tag==="string"&&tag.trim()&&tag.length<=160&&typeof label==="string"&&label.trim()&&label.length<=240)
        pairs.push([tag,label.trim()]);
    }
    if(exact){
      const body=data?.body;
      if(!body)return {error:"response"};
      // Pixiv can include translations for related tags. Bind each to its own
      // name, prioritising the requested tag. Never infer a label by position.
      const table=body.tagTranslation;
      if(table&&typeof table==="object"&&!Array.isArray(table)){
        if(Object.hasOwn(table,keyword))add(keyword,label(table[keyword]));
        for(const tag of Object.keys(table)){
          if(pairs.length>=100)break;
          if(tag!==keyword)add(tag,label(table[tag]));
        }
      }
      if(Array.isArray(body.breadcrumbs?.successor)){
        for(const row of body.breadcrumbs.successor.slice(0,40)){
          if(!pairs.some(([tag])=>tag===row?.tag))add(row?.tag,label(row?.translation));
        }
      }
    }else{
      if(!Array.isArray(data?.candidates))return {error:"response"};
      for(const row of data.candidates.slice(0,40))add(row?.tag_name,label(row?.tag_translation));
    }
    return {pairs};
  }catch{return {error:"response"};}
}
