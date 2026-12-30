/** Words that can be hidden: easy English nouns, "english:korean", one line per topic. The practice words are kept out. */
const RAW = `
apple:사과 banana:바나나 lemon:레몬 orange:오렌지 grape:포도 strawberry:딸기 peach:복숭아 watermelon:수박 pineapple:파인애플 cherry:체리 pear:배(과일) coconut:코코넛 mango:망고 kiwi:키위 blueberry:블루베리 tomato:토마토 fruit:과일
potato:감자 onion:양파 carrot:당근 corn:옥수수 garlic:마늘 pepper:후추 cucumber:오이 mushroom:버섯 pumpkin:호박 cabbage:양배추 bean:콩 peanut:땅콩 vegetable:채소 ginger:생강 lettuce:상추 rice:쌀 nut:견과
bread:빵 butter:버터 cheese:치즈 egg:달걀 meat:고기 beef:소고기 pork:돼지고기 bacon:베이컨 sausage:소시지 salad:샐러드 soup:수프 noodle:국수 pizza:피자 hamburger:햄버거 sandwich:샌드위치 steak:스테이크 pasta:파스타 curry:카레 salt:소금 sauce:소스
cake:케이크 candy:사탕 chocolate:초콜릿 cookie:쿠키 honey:꿀 sugar:설탕 jam:잼 pie:파이 donut:도넛 gum:껌 pudding:푸딩 popcorn:팝콘 dessert:디저트 snack:간식 cream:크림 syrup:시럽 pancake:팬케이크
coffee:커피 tea:차(음료) milk:우유 water:물 juice:주스 beer:맥주 wine:와인 soda:탄산음료 alcohol:술 breakfast:아침식사 lunch:점심식사 dinner:저녁식사 meal:식사 menu:메뉴 recipe:요리법 taste:맛
dog:개 cat:고양이 cow:소 pig:돼지 horse:말 sheep:양 goat:염소 rabbit:토끼 mouse:쥐 donkey:당나귀 pet:반려동물 puppy:강아지 kitten:새끼고양이 hamster:햄스터
bear:곰 lion:사자 tiger:호랑이 elephant:코끼리 monkey:원숭이 wolf:늑대 fox:여우 deer:사슴 giraffe:기린 zebra:얼룩말 kangaroo:캥거루 panda:판다 camel:낙타 gorilla:고릴라 squirrel:다람쥐 bat:박쥐 leopard:표범
bird:새 chicken:닭 duck:오리 goose:거위 eagle:독수리 owl:올빼미 penguin:펭귄 parrot:앵무새 swan:백조 pigeon:비둘기 crow:까마귀 turkey:칠면조 feather:깃털 wing:날개 nest:둥지 peacock:공작
fish:물고기 whale:고래 shark:상어 dolphin:돌고래 octopus:문어 crab:게 shrimp:새우 lobster:바닷가재 salmon:연어 tuna:참치 shell:조개껍데기 oyster:굴 turtle:거북이 seal:물개 squid:오징어 jellyfish:해파리
frog:개구리 snake:뱀 lizard:도마뱀 crocodile:악어 dinosaur:공룡 spider:거미 bee:벌 ant:개미 butterfly:나비 mosquito:모기 fly:파리 worm:벌레 snail:달팽이 beetle:딱정벌레 dragonfly:잠자리 cockroach:바퀴벌레
flower:꽃 tree:나무 leaf:나뭇잎 grass:풀 root:뿌리 seed:씨앗 rose:장미 sunflower:해바라기 tulip:튤립 bamboo:대나무 cactus:선인장 branch:나뭇가지 plant:식물 lily:백합 garden:정원 forest:숲 jungle:정글 wood:목재
mountain:산 river:강 lake:호수 beach:해변 island:섬 desert:사막 valley:골짜기 cave:동굴 waterfall:폭포 volcano:화산 hill:언덕 cliff:절벽 rock:바위 stone:돌 sand:모래 mud:진흙 soil:흙 pond:연못 field:들판
sun:태양 moon:달 star:별 planet:행성 earth:지구 sky:하늘 space:우주 rocket:로켓 astronaut:우주비행사 alien:외계인 satellite:인공위성 comet:혜성 galaxy:은하 telescope:망원경
rain:비 snow:눈(날씨) wind:바람 cloud:구름 storm:폭풍 thunder:천둥 lightning:번개 rainbow:무지개 fog:안개 ice:얼음 weather:날씨 temperature:온도 earthquake:지진 flood:홍수 tornado:회오리바람 sunshine:햇빛 snowman:눈사람 drought:가뭄
spring:봄 summer:여름 autumn:가을 winter:겨울 morning:아침 night:밤 evening:저녁 noon:정오 midnight:자정 sunset:해넘이 dawn:새벽 weekend:주말 calendar:달력 season:계절 century:세기 future:미래 yesterday:어제 tomorrow:내일 minute:분(시간)
baby:아기 child:아이 brother:형제 sister:자매 mother:어머니 father:아버지 uncle:삼촌 aunt:이모·고모 cousin:사촌 grandmother:할머니 grandfather:할아버지 twin:쌍둥이 husband:남편 wife:아내 family:가족 son:아들 daughter:딸 parent:부모
friend:친구 neighbor:이웃 enemy:적 boss:상사 stranger:낯선 사람 guest:손님 customer:고객 leader:지도자 hero:영웅 genius:천재 beggar:거지 teenager:청소년 adult:어른 human:인간 crowd:군중 team:팀 fan:팬 champion:챔피언
doctor:의사 nurse:간호사 dentist:치과의사 farmer:농부 soldier:군인 police:경찰 firefighter:소방관 pilot:조종사 lawyer:변호사 judge:판사 chef:요리사 baker:제빵사 waiter:웨이터 driver:운전사 sailor:선원 scientist:과학자 engineer:기술자 architect:건축가 barber:이발사 butcher:정육점 주인
singer:가수 actor:배우 dancer:무용수 painter:화가 writer:작가 poet:시인 musician:음악가 photographer:사진작가 journalist:기자 magician:마술사 clown:광대 model:모델 director:감독 comedian:코미디언 athlete:운동선수
king:왕 queen:여왕 prince:왕자 princess:공주 knight:기사 castle:성 crown:왕관 palace:궁전 throne:왕좌 emperor:황제 servant:하인 treasure:보물 legend:전설 pyramid:피라미드 mummy:미라 temple:사원
thief:도둑 detective:탐정 spy:스파이 murder:살인 crime:범죄 prison:감옥 pirate:해적 killer:살인자 victim:피해자 witness:목격자 clue:단서 trap:함정 secret:비밀 lie:거짓말 court:법정 criminal:범죄자
ghost:유령 witch:마녀 dragon:용 monster:괴물 vampire:흡혈귀 zombie:좀비 angel:천사 devil:악마 fairy:요정 giant:거인 mermaid:인어 unicorn:유니콘 magic:마법 wizard:마법사 robot:로봇 heaven:천국 hell:지옥 god:신
arm:팔 leg:다리(몸) hand:손 foot:발 finger:손가락 head:머리 face:얼굴 eye:눈(몸) ear:귀 nose:코 mouth:입 tooth:이 tongue:혀 lip:입술 neck:목 shoulder:어깨 knee:무릎 hair:머리카락 beard:턱수염 elbow:팔꿈치 toe:발가락
blood:피 bone:뼈 brain:뇌 heart:심장 skin:피부 stomach:위 muscle:근육 lung:폐 skeleton:해골 tear:눈물 sweat:땀 voice:목소리 breath:숨 wrinkle:주름 tail:꼬리 fur:털 body:몸
medicine:약 fever:열 cough:기침 headache:두통 cancer:암 virus:바이러스 wound:상처 bandage:붕대 surgery:수술 pain:통증 disease:질병 poison:독 vaccine:백신 pill:알약 ambulance:구급차 allergy:알레르기 vitamin:비타민 pregnancy:임신
love:사랑 anger:분노 fear:두려움 joy:기쁨 sadness:슬픔 happiness:행복 hope:희망 jealousy:질투 courage:용기 loneliness:외로움 stress:스트레스 surprise:놀람 shame:부끄러움 pride:자부심 laughter:웃음 smile:미소 regret:후회 boredom:지루함
dream:꿈 sleep:잠 memory:기억 idea:생각 luck:행운 peace:평화 freedom:자유 truth:진실 death:죽음 life:삶 birth:탄생 success:성공 failure:실패 promise:약속 danger:위험 mistake:실수 habit:습관 age:나이 justice:정의 power:힘
shirt:셔츠 dress:드레스 skirt:치마 coat:외투 jacket:재킷 sweater:스웨터 jeans:청바지 pants:바지 sock:양말 shoe:신발 boot:부츠 hat:모자 glove:장갑 scarf:목도리 belt:벨트 tie:넥타이 uniform:제복 pajamas:잠옷 swimsuit:수영복 button:단추 pocket:주머니
ring:반지 necklace:목걸이 earring:귀걸이 diamond:다이아몬드 gold:금 silver:은 jewel:보석 perfume:향수 lipstick:립스틱 glasses:안경 sunglasses:선글라스 watch:손목시계 umbrella:우산 wallet:지갑 bag:가방 backpack:배낭 mask:가면 wig:가발 tattoo:문신
house:집 room:방 kitchen:부엌 bathroom:욕실 bedroom:침실 roof:지붕 wall:벽 floor:바닥 door:문 window:창문 stairs:계단 elevator:엘리베이터 garage:차고 basement:지하실 balcony:발코니 fence:울타리 chimney:굴뚝 apartment:아파트 ceiling:천장
bed:침대 chair:의자 table:탁자 desk:책상 sofa:소파 lamp:램프 mirror:거울 clock:시계 pillow:베개 blanket:담요 carpet:카펫 curtain:커튼 drawer:서랍 shelf:선반 candle:양초 furniture:가구 vase:꽃병 towel:수건 bathtub:욕조 toilet:변기
cup:컵 plate:접시 bowl:그릇 spoon:숟가락 fork:포크 knife:칼 bottle:병 pan:프라이팬 oven:오븐 refrigerator:냉장고 kettle:주전자 chopsticks:젓가락 straw:빨대 stove:난로 glass:유리 tray:쟁반 apron:앞치마 blender:믹서기
soap:비누 shampoo:샴푸 toothbrush:칫솔 comb:빗 broom:빗자루 sponge:스펀지 trash:쓰레기 laundry:빨래 needle:바늘 scissors:가위 razor:면도기 bucket:양동이 dust:먼지 vacuum:진공청소기 tissue:휴지 shower:샤워
hammer:망치 nail:못 saw:톱 ladder:사다리 rope:밧줄 key:열쇠 lock:자물쇠 box:상자 basket:바구니 shovel:삽 axe:도끼 chain:사슬 wheel:바퀴 drill:드릴 screw:나사 tape:테이프 glue:풀(접착제) magnet:자석 tent:텐트 flashlight:손전등 battery:건전지
gun:총 bomb:폭탄 sword:검 shield:방패 arrow:화살 bullet:총알 tank:탱크 war:전쟁 army:군대 battle:전투 missile:미사일 weapon:무기 flag:깃발 armor:갑옷 castle:성 victory:승리 helmet:헬멧
computer:컴퓨터 phone:전화기 camera:카메라 television:텔레비전 radio:라디오 keyboard:키보드 printer:프린터 internet:인터넷 email:이메일 password:비밀번호 website:웹사이트 battery:건전지 speaker:스피커 microphone:마이크 headphones:헤드폰 laptop:노트북 screen:화면 photo:사진 machine:기계 calculator:계산기
car:자동차 bus:버스 train:기차 truck:트럭 taxi:택시 subway:지하철 bicycle:자전거 motorcycle:오토바이 airplane:비행기 helicopter:헬리콥터 boat:배 ship:선박 submarine:잠수함 ferry:여객선 tractor:트랙터 balloon:풍선 parachute:낙하산 sled:썰매 engine:엔진
road:도로 bridge:다리(건너는) street:거리 tunnel:터널 traffic:교통 airport:공항 station:역 ticket:표 passport:여권 map:지도 compass:나침반 suitcase:여행가방 passenger:승객 gasoline:휘발유 accident:사고 highway:고속도로 harbor:항구 tourist:관광객 seatbelt:안전벨트
hospital:병원 hotel:호텔 bank:은행 library:도서관 museum:박물관 restaurant:식당 theater:극장 church:교회 market:시장 factory:공장 farm:농장 zoo:동물원 park:공원 pharmacy:약국 bakery:빵집 stadium:경기장 supermarket:슈퍼마켓 cinema:영화관 tower:탑 office:사무실 lighthouse:등대 aquarium:수족관
city:도시 village:마을 country:나라 capital:수도 map:지도 border:국경 world:세계 president:대통령 government:정부 election:선거 law:법 tax:세금 police:경찰 king:왕 citizen:시민 language:언어 society:사회 culture:문화
money:돈 coin:동전 price:가격 gift:선물 store:가게 job:직업 salary:월급 business:사업 factory:공장 company:회사 meeting:회의 receipt:영수증 debt:빚 discount:할인 advertisement:광고 lottery:복권 credit:신용 insurance:보험
student:학생 teacher:선생님 classroom:교실 homework:숙제 exam:시험 lesson:수업 pencil:연필 pen:펜 eraser:지우개 paper:종이 notebook:공책 book:책 dictionary:사전 ruler:자 blackboard:칠판 university:대학교 graduation:졸업 question:질문 answer:답 crayon:크레용
science:과학 history:역사 math:수학 chemistry:화학 experiment:실험 number:숫자 letter:편지 alphabet:알파벳 word:단어 sentence:문장 circle:원 triangle:삼각형 square:정사각형 color:색깔 electricity:전기 energy:에너지 gravity:중력 atom:원자 shadow:그림자
music:음악 song:노래 piano:피아노 guitar:기타 violin:바이올린 drum:드럼 trumpet:트럼펫 flute:플루트 bell:종 whistle:호루라기 concert:콘서트 orchestra:오케스트라 opera:오페라 dance:춤 ballet:발레 rhythm:리듬 band:밴드 noise:소음 silence:침묵
art:예술 painting:그림 statue:조각상 movie:영화 story:이야기 novel:소설 poem:시 cartoon:만화 newspaper:신문 magazine:잡지 news:뉴스 comedy:코미디 joke:농담 diary:일기 stage:무대 brush:붓 festival:축제 circus:서커스 fiction:허구
soccer:축구 baseball:야구 basketball:농구 tennis:테니스 golf:골프 volleyball:배구 boxing:권투 swimming:수영 skiing:스키 marathon:마라톤 bowling:볼링 hockey:하키 wrestling:레슬링 yoga:요가 surfing:서핑 fishing:낚시 hiking:등산 archery:양궁 skating:스케이트
ball:공 toy:장난감 doll:인형 puzzle:퍼즐 game:게임 chess:체스 card:카드 dice:주사위 kite:연 swing:그네 slide:미끄럼틀 playground:놀이터 medal:메달 trophy:트로피 race:경주 goal:골 jump:점프 camping:캠핑 picnic:소풍 hobby:취미
party:파티 birthday:생일 wedding:결혼식 funeral:장례식 holiday:휴일 vacation:방학·휴가 marriage:결혼 divorce:이혼 kiss:키스 date:데이트 firework:불꽃놀이 ceremony:의식 prayer:기도 religion:종교
fire:불 smoke:연기 steam:증기 oil:기름 plastic:플라스틱 metal:금속 iron:철 coal:석탄 cotton:솜 leather:가죽 wool:양모 rubber:고무 concrete:콘크리트 brick:벽돌 crane:크레인 bubble:거품 mirror:거울 ash:재 light:빛 darkness:어둠`

export type Word = { en: string; ko: string }

const seen = new Set<string>()
/** Topics of words. A word listed under two topics counts for the first one. */
export const TOPICS: Word[][] = RAW.trim().split('\n').map(line =>
  Array.from(line.matchAll(/([a-z]+):(.+?)(?= [a-z]+:|$)/g), m => ({ en: m[1], ko: m[2] }))
    .filter(w => !seen.has(w.en) && !!seen.add(w.en)))
export const HIDDEN = TOPICS.flat()
