// The words for Find the Faker. Each topic: its name, clues that fit nearly anything in it (what somebody bluffing would say), then twelve words with
// clues for each. People type their own clues. These are for the computer players, so they can join in and bluff.
const RAW = `
Food|tasty,dinner,hungry,yum,plate,delicious,eat,order
Pizza:cheese,slice,pepperoni,crust,round,delivery,Italian
Burger:bun,patty,ketchup,grill,fries,drive-thru,juicy
Taco:shell,salsa,Tuesday,Mexican,crunchy,folded,spicy
Sushi:rice,raw,chopsticks,roll,Japan,wasabi,seaweed
Hot dog:mustard,ballpark,long,bun,relish,street,sausage
Pancakes:syrup,breakfast,stack,flip,butter,fluffy,morning
Fried chicken:crispy,bucket,wings,drumstick,greasy,southern,crunchy
Ice cream:cone,cold,scoop,melt,vanilla,summer,sprinkles
Spaghetti:noodles,sauce,twirl,meatballs,long,Italian,slurp
Kebab:skewer,lamb,grill,smoky,pita,spices,onion
Popcorn:movies,butter,salty,kernel,bag,microwave,crunchy
Steak:rare,medium,knife,expensive,beef,juicy,grill

Fruit|sweet,juicy,healthy,fresh,tree,snack,ripe,vitamins
Banana:peel,monkey,yellow,slip,bunch,curved,potassium
Apple:doctor,crunchy,red,teacher,pie,core,phone
Watermelon:seeds,summer,huge,green,slice,picnic,heavy
Pineapple:spiky,pizza,crown,tropical,Hawaii,yellow,prickly
Strawberry:red,seeds,shortcake,small,jam,heart,cream
Orange:peel,Florida,round,juice,breakfast,color,slices
Lemon:sour,yellow,squeeze,tea,face,bitter,water
Coconut:hard,milk,palm,beach,island,crack,hairy
Grapes:bunch,wine,purple,raisins,small,feed,vine
Mango:tropical,smoothie,pit,golden,sticky,India,messy
Pomegranate:seeds,red,messy,royal,work,stain,ruby
Cherry:pair,top,stem,red,pit,sundae,small

Animals|legs,cute,wild,zoo,big,teeth,tail,nature
Dog:bark,loyal,leash,fetch,bone,puppy,walk
Cat:meow,lazy,litter,nine,scratch,independent,whiskers
Lion:king,mane,roar,Africa,pride,jungle,brave
Elephant:trunk,memory,gray,huge,ears,peanuts,tusks
Monkey:banana,climb,swing,funny,tree,mischief,hairy
Snake:slither,venom,skin,hiss,long,scary,sneaky
Shark:fin,ocean,bite,movie,blood,swim,scary
Penguin:ice,tuxedo,waddle,cold,black,bird,slide
Horse:ride,saddle,gallop,cowboy,race,stable,bet
Chicken:egg,road,coop,wings,cluck,farm,scared
Giraffe:neck,tall,spots,leaves,long,view,Africa
Camel:hump,desert,spit,thirsty,ride,sand,slow

Jobs|work,uniform,boss,money,busy,training,tired,early
Doctor:sick,white,stethoscope,wait,checkup,smart,nurse
Teacher:class,homework,apple,patient,summer,board,grade
Police officer:badge,siren,donut,arrest,ticket,car,law
Firefighter:hose,truck,ladder,brave,smoke,hero,helmet
Chef:hat,kitchen,knife,menu,taste,yelling,hot
Pilot:sky,wings,captain,travel,cockpit,fly,announcement
Barber:fade,scissors,chair,gossip,razor,mirror,beard
Dentist:drill,floss,scary,chair,open,white,cavity
Farmer:tractor,cows,early,field,corn,hat,mud
Lawyer:suit,court,expensive,argue,objection,talk,briefcase
Plumber:pipes,leak,wrench,mustache,sink,water,messy
Taxi driver:yellow,meter,traffic,city,horn,airport,tip

Sports|team,sweat,score,win,practice,fans,points,coach
Soccer:goal,feet,world,kick,net,field,flop
Basketball:dunk,tall,hoop,orange,court,sneakers,buzzer
Boxing:gloves,ring,punch,round,knockout,bell,bruise
Tennis:racket,net,love,serve,yellow,grunt,court
Golf:hole,club,quiet,green,cart,rich,swing
Swimming:pool,goggles,lap,wet,chlorine,water,breath
Bowling:strike,pins,shoes,alley,lane,gutter,heavy
Football:touchdown,helmet,Sunday,tackle,wings,quarterback,halftime
Baseball:bat,pitcher,base,cap,peanuts,home,long
Wrestling:mat,pin,mask,chair,fake,grab,belt
Skiing:snow,slope,poles,mountain,cold,goggles,lift
Ping pong:table,paddle,fast,bounce,basement,small,spin

Places in town|busy,people,parking,open,building,visit,crowded,downtown
Airport:gate,security,delay,luggage,passport,early,plane
Hospital:nurse,bed,sick,emergency,gown,quiet,bill
School:bus,learn,bell,kids,desk,books,lunch
Gym:sweat,weights,mirror,January,muscles,smell,membership
Beach:sand,waves,sun,towel,shells,swim,tan
Casino:chips,slots,lucky,lights,lose,cards,night
Movie theater:popcorn,dark,screen,ticket,quiet,sticky,date
Gas station:pump,snacks,fill,road,expensive,corner,car
Zoo:cage,lion,family,map,smell,monkeys,feed
Bank:money,vault,teller,robber,line,pen,loan
Supermarket:cart,aisle,milk,list,checkout,coupon,frozen
Library:books,quiet,shush,card,read,late,shelves

Countries|travel,flag,far,vacation,passport,history,visit,culture
Italy:boot,pasta,Rome,gondola,pizza,romantic,gelato
Mexico:tacos,sombrero,tequila,Cancun,spicy,mariachi,beach
Egypt:pyramids,pharaoh,desert,mummy,Nile,camel,ancient
Japan:sushi,Tokyo,anime,trains,samurai,island,polite
Brazil:carnival,soccer,Amazon,samba,Rio,beach,green
Iraq:Baghdad,Tigris,dates,Babylon,tea,rivers,ancient
Canada:maple,hockey,cold,moose,polite,syrup,snow
France:Paris,bread,wine,cheese,romance,tower,baguette
Australia:kangaroo,outback,Sydney,koala,surf,far,barbecue
India:curry,elephant,spices,Bollywood,crowded,cricket,colorful
Philippines:islands,Manila,karaoke,jeepney,adobo,beach,basketball
China:wall,panda,dragon,dumplings,huge,tea,Beijing

Around the house|room,clean,home,daily,big,use,furniture,old
Couch:lazy,cushion,nap,remote,soft,crumbs,living
Fridge:cold,food,magnets,light,midnight,leftovers,milk
Toilet:flush,seat,private,paper,clog,sit,throne
Shower:wet,steam,singing,soap,morning,naked,curtain
Bed:sleep,pillow,blanket,jump,sheets,tired,king
Television:remote,watch,screen,shows,news,channel,loud
Microwave:beep,popcorn,minutes,leftovers,spin,quick,buttons
Vacuum:loud,floor,suck,dust,carpet,cord,chore
Mirror:reflection,look,selfie,glass,seven,vain,face
Washing machine:spin,socks,detergent,clothes,shake,loud,load
Lamp:light,shade,bulb,switch,genie,read,corner
Stairs:steps,climb,up,fall,tired,railing,basement

Drinks|thirsty,cup,sip,glass,cold,pour,bottle,refreshing
Coffee:morning,beans,black,awake,mug,bitter,office
Tea:leaves,British,kettle,sugar,bag,relax,mint
Water:clear,free,ocean,healthy,plain,eight,tap
Beer:foam,keg,bar,football,belly,buzz,can
Milk:cow,white,cereal,cookies,carton,baby,mustache
Orange juice:breakfast,squeeze,pulp,vitamin,Florida,morning,carton
Soda:bubbles,can,sugar,burp,fizzy,straw,fountain
Wine:grapes,red,cork,fancy,France,dinner,cellar
Smoothie:blender,fruit,healthy,thick,straw,gym,green
Lemonade:stand,sour,summer,yellow,kids,squeeze,ice
Hot chocolate:marshmallow,winter,cozy,mug,snow,sweet,whipped
Whiskey:barrel,burn,Scotland,cigar,rocks,strong,cowboy

Game night|play,win,friends,turns,lucky,fun,lose,cheat
Poker:bluff,chips,face,fold,river,Vegas,hold
Chess:king,smart,board,slow,knight,check,castle
Dominoes:dots,fall,line,tiles,double,slam,match
Spades:partner,trump,black,shovel,bid,trick,cards
Backgammon:checkers,double,home,race,ancient,points,board
Bingo:grandma,numbers,shout,balls,church,row,card
Monopoly:hotel,rent,jail,fight,forever,banker,thimble
Darts:bullseye,bar,throw,sharp,wall,point,aim
Pool:stick,table,eight,chalk,pocket,break,rack
Roulette:wheel,red,spin,bet,number,ball,black
Dice:roll,cubes,seven,shake,snake,dots,luck
Hide and seek:count,closet,quiet,kids,found,peek,ready

Things that go|fast,ride,trip,driver,loud,travel,engine,seat
Motorcycle:helmet,leather,loud,wheels,gang,risky,wind
Truck:big,haul,horn,cargo,diesel,trailer,highway
Helicopter:blades,hover,news,rescue,chop,landing,loud
Submarine:deep,periscope,yellow,ocean,torpedo,sandwich,underwater
Bicycle:pedal,chain,balance,bell,kids,exercise,basket
Bus:stop,yellow,crowded,cheap,wheels,late,route
Train:tracks,station,whistle,choo,conductor,cars,long
Taxi:meter,yellow,city,hail,backseat,airport,tip
Jet ski:water,splash,summer,wave,rent,vest,lake
Airplane:wings,sky,peanuts,runway,window,turbulence,ticket
Skateboard:trick,ramp,teenager,fall,wheels,park,flip
Ambulance:siren,emergency,sick,white,hurry,lights,stretcher

Clothes|wear,fit,store,closet,fashion,size,laundry,pretty
Socks:feet,pair,missing,smell,drawer,holes,Christmas
Hat:head,shade,top,cowboy,brim,bald,sun
Tie:knot,office,neck,father,formal,choke,silk
Jeans:blue,pockets,denim,tight,ripped,casual,zipper
Sunglasses:cool,eyes,beach,dark,celebrity,summer,tint
Belt:buckle,waist,leather,loops,karate,tight,hold
Gloves:hands,winter,fingers,boxing,warm,pair,thief
Boots:cowboy,mud,rain,heavy,stomp,laces,hiking
Swimsuit:beach,pool,bikini,wet,summer,tan,small
Scarf:neck,winter,knit,wrap,long,warm,grandma
Suit:wedding,business,formal,sharp,jacket,interview,expensive
Pajamas:sleep,cozy,night,flannel,lazy,morning,slumber

Music|loud,sound,song,play,band,rhythm,stage,talent
Guitar:strings,strum,rock,pick,campfire,solo,wood
Drums:sticks,beat,bang,neighbors,sweaty,bass,garage
Piano:keys,black,classical,bench,grand,lessons,heavy
Violin:bow,strings,sad,chin,fancy,small,squeak
Trumpet:brass,jazz,blow,cheeks,parade,gold,army
Microphone:singer,test,hold,feedback,drop,voice,stand
DJ:club,turntable,party,mix,headset,night,request
Karaoke:drunk,lyrics,embarrassing,screen,bar,terrible,duet
Concert:crowd,tickets,lights,stadium,live,expensive,merch
Headphones:ears,private,wireless,ignore,travel,charge,cord
Saxophone:jazz,sexy,brass,curved,reed,gold,smooth
Choir:church,robes,harmony,group,Christmas,angels,sing

Movie characters|costume,scary,hero,film,sequel,famous,fight,pretend
Superhero:cape,save,powers,mask,strong,flying,comics
Zombie:brains,slow,dead,bite,hungry,apocalypse,groan
Vampire:fangs,blood,garlic,coffin,night,bat,pale
Pirate:parrot,treasure,ship,eyepatch,rum,hook,arrr
Robot:metal,beep,future,battery,arms,machine,human
Ghost:sheet,boo,haunted,invisible,white,house,float
Cowboy:hat,lasso,horse,west,boots,saloon,showdown
Spy:secret,gadget,martini,tuxedo,undercover,sneaky,agent
Alien:space,green,ship,abduct,Mars,probe,planet
Ninja:black,silent,sword,star,sneaky,Japan,quick
Wizard:wand,beard,magic,spell,robe,old,castle
Dinosaur:extinct,huge,park,roar,fossil,teeth,egg

Parties and holidays|celebrate,family,food,fun,yearly,music,guests,pictures
Birthday:cake,candles,older,wish,balloons,presents,surprise
Wedding:ring,dress,vows,dance,expensive,crying,bouquet
Halloween:candy,costume,pumpkin,October,spooky,doorbell,witch
Christmas:tree,Santa,presents,snow,lights,cookies,stockings
New Year's Eve:midnight,countdown,champagne,kiss,fireworks,ball,resolution
Thanksgiving:turkey,November,football,stuffing,nap,uncles,gravy
Barbecue:grill,ribs,backyard,smoke,summer,dad,apron
Valentine's Day:roses,chocolate,heart,date,February,card,lonely
Graduation:cap,diploma,gown,proud,throw,speech,degree
Eid:prayer,sweets,moon,Ramadan,cousins,cash,feast
Baby shower:diapers,pink,blue,gifts,pregnant,tiny,women
Bachelor party:Vegas,groom,wild,secret,drunk,regret,guys

At the beach|sunny,summer,vacation,hot,water,relax,outside,fun
Sand:castle,dig,everywhere,dry,bucket,shoes,grains
Wave:surf,crash,big,hello,foam,ride,splash
Surfboard:wax,stand,balance,ride,Hawaii,fin,dude
Umbrella:shade,rain,open,pole,wind,handle,fold
Sunscreen:lotion,white,rub,nose,sticky,greasy,bottle
Lifeguard:whistle,tower,save,red,chair,muscles,watch
Seashell:ear,collect,pretty,spiral,necklace,small,listen
Crab:claws,pinch,sideways,red,legs,butter,pot
Towel:dry,lay,wet,wrap,striped,bathroom,fold
Flip-flops:feet,toes,loud,cheap,rubber,shower,blister
Boat:sail,captain,anchor,float,fishing,seasick,rich
Sunburn:red,peel,ouch,aloe,lobster,sleep,regret

In the kitchen|cook,food,counter,metal,clean,dinner,hot,drawer
Knife:sharp,cut,steak,block,careful,chop,blade
Oven:bake,hot,cookies,door,timer,Thanksgiving,mitt
Toaster:bread,pop,crumbs,slots,breakfast,burnt,bagel
Blender:smoothie,loud,mix,spin,lid,ice,margarita
Frying pan:eggs,sizzle,oil,handle,cartoon,bacon,flip
Fork:stab,prongs,salad,road,left,pasta,poke
Sink:dishes,faucet,drain,soap,wash,full,wet
Spatula:flip,pancakes,burger,flat,rubber,grill,turn
Apron:chef,strings,kiss,stain,cloth,wear,grandma
Kettle:tea,whistle,boil,steam,water,black,British
Plate:round,spin,stack,break,Greek,paper,white
Trash can:smell,bag,full,raccoon,lid,flies,curb

Outdoors|nature,weather,beautiful,big,outside,photo,wild,air
Rain:wet,cloud,puddle,drops,boots,smell,gray
Snow:white,cold,shovel,angel,flakes,closed,ball
Thunder:loud,storm,clap,scared,lightning,boom,dog
Tornado:spin,Kansas,basement,wind,funnel,destroy,siren
Rainbow:colors,gold,arch,seven,unicorn,pretty,end
Desert:sand,camel,thirsty,cactus,hot,dry,empty
Volcano:lava,erupt,smoke,Hawaii,hot,ash,island
Moon:night,cheese,full,wolf,crater,astronaut,tide
Ocean:salt,deep,blue,fish,waves,whale,ships
Waterfall:cliff,barrel,loud,mist,rocks,hidden,jump
Mountain:climb,peak,ski,goat,tall,hike,view
Jungle:monkeys,vines,humid,Tarzan,trees,bugs,green

At school|kids,learn,lessons,boring,morning,years,desk,friends
Homework:dog,late,night,copy,forgot,paper,excuse
Teacher:desk,strict,apple,grade,board,glasses,summer
Recess:playground,run,swings,ball,break,outside,bell
Backpack:heavy,zipper,straps,books,shoulders,wheels,camping
Exam:study,nervous,cheat,quiet,fail,answers,sweat
Lunch:tray,noon,trade,sandwich,milk,line,cafeteria
Math:numbers,hard,calculator,plus,hate,problems,pi
Principal:office,trouble,boss,strict,suit,walkie,announcement
Pencil:sharp,eraser,yellow,write,wood,lead,borrow
School bus:yellow,loud,stop,back,driver,wheels,early
Gym class:sweat,rope,dodgeball,shorts,locker,whistle,picked
Prom:dance,limo,dress,corsage,king,slow,awkward

In the toolbox|garage,fix,build,dad,metal,useful,project,store
Hammer:bang,thumb,Thor,hit,heavy,claw,pound
Drill:hole,loud,spin,battery,bit,dentist,wall
Ladder:climb,tall,luck,steps,roof,fall,lean
Tape:sticky,roll,rip,duct,gift,silver,measure
Paint:color,brush,wall,wet,roller,bucket,art
Nail:finger,small,point,wood,picture,polish,rust
Screwdriver:turn,vodka,flat,tight,handle,star,twist
Flashlight:dark,camping,battery,beam,ghost,power,search
Saw:cut,wood,horror,teeth,sharp,magician,dust
Glue:stick,bond,paper,white,horse,fingers,crafts
Shovel:dig,snow,dirt,grave,garden,hole,scoop
Key:lock,lost,door,ring,car,piano,spare

The body|two,skin,mirror,touch,everybody,hurt,wash,face
Nose:smell,pick,run,big,Rudolph,sneeze,clown
Teeth:brush,dentist,bite,white,fairy,smile,gold
Belly:button,beer,full,laugh,dance,rub,pregnant
Beard:whiskers,Santa,shave,itchy,long,wizard,crumbs
Elbow:funny,bend,macaroni,arm,lean,rude,grease
Tongue:taste,lick,lizard,twister,pink,kiss,burn
Feet:shoes,stink,ten,tickle,walk,bare,inches
Eyebrow:raise,pluck,angry,one,thread,surprised,arch
Hair:cut,bald,shampoo,wig,long,dye,brush
Heart:love,beat,broken,red,attack,blood,Valentine
Ear:listen,wax,ring,pierced,corn,whisper,elephant
Thumb:up,hitchhike,baby,text,green,war,print

On your phone|screen,charge,app,hold,daily,text,addicted,tap
Selfie:pose,duck,mirror,stick,filter,arm,vain
Voicemail:beep,mom,ignore,message,missed,full,old
Alarm:morning,snooze,loud,hate,early,clock,beep
Camera:lens,smile,flash,zoom,click,memories,front
Battery:dead,percent,red,charger,low,power,panic
Map:lost,directions,pin,left,traffic,blue,street
Password:forgot,secret,reset,birthday,stars,capital,hacker
Emoji:smiley,poop,yellow,heart,laughing,face,eggplant
Group chat:friends,mute,drama,notifications,leave,memes,annoying
Ringtone:loud,song,embarrassing,meeting,vibrate,annoying,answer
Calculator:math,tip,numbers,plus,cheat,sum,homework
Video call:grandma,frozen,mute,face,work,pajamas,wave

Road trip|car,long,drive,highway,bored,hours,windows,far
Traffic:jam,honk,rush,red,slow,angry,accident
GPS:lost,voice,recalculating,turn,satellite,route,left
Flat tire:jack,spare,nail,pop,rubber,stuck,pump
Gas:pump,smell,expensive,beans,tank,empty,burrito
Motel:cheap,sketchy,key,bed,neon,ice,bugs
Speeding ticket:cop,siren,fast,fine,excuse,radar,court
Radio:music,static,fight,station,loud,dial,news
Snacks:chips,crumbs,candy,hungry,sharing,jerky,salty
Suitcase:pack,wheels,heavy,trunk,clothes,zipper,sit
Parking:space,meter,parallel,garage,circle,valet,tight
Toll booth:coins,lane,pay,bridge,exact,gate,line
Car wash:soap,brushes,shiny,neutral,wet,wax,bubbles

At the casino|money,lucky,lights,night,gamble,lose,win,loud
Slot machine:lever,cherries,spin,grandma,coins,sevens,noise
Blackjack:twenty-one,hit,bust,stand,ace,count,cards
Roulette:wheel,red,black,ball,number,spin,Russian
Chips:stack,colorful,cash,toss,clay,salsa,count
Dealer:shuffle,vest,hands,cards,fast,cut,tip
Jackpot:million,bells,dream,huge,scream,progressive,taxes
Buffet:plate,crab,full,line,regret,unlimited,shrimp
Poker face:bluff,serious,sunglasses,Gaga,blank,hide,straight
High roller:rich,suite,limo,whale,suit,cigar,VIP
Dice:roll,craps,blow,seven,table,snake,throw
Security:cameras,earpiece,guard,kicked,watching,big,door
Las Vegas:desert,strip,Elvis,wedding,secret,neon,Nevada

Cigar lounge|classy,relax,guys,smoky,night,slow,leather,conversation
Cigar:Cuban,long,brown,band,puff,rolled,smell
Lighter:flame,flick,torch,pocket,click,fuel,burn
Ashtray:dirty,glass,gray,tap,table,butt,empty
Whiskey:barrel,neat,rocks,Scotland,burn,amber,bottle
Humidor:box,cedar,wet,storage,wood,moisture,keep
Armchair:sit,comfortable,sink,fireplace,brown,big,grandpa
Smoke:cloud,rings,cough,gray,fire,signal,alarm
Cuba:island,Havana,embargo,cars,Castro,beach,salsa
Cutter:guillotine,sharp,snip,end,blade,finger,clip
Poker:chips,bluff,cards,fold,table,face,bet
Jazz:saxophone,smooth,trumpet,New Orleans,cool,improvise,blues
Bartender:pour,shake,listen,tip,mix,towel,counter

Sweet stuff|sugar,dessert,treat,kids,delicious,cavity,craving,bakery
Donut:hole,cop,glazed,round,sprinkles,dozen,dunk
Chocolate:dark,milk,melt,Valentine,bar,Swiss,brown
Cupcake:frosting,small,birthday,wrapper,sprinkles,swirl,liner
Baklava:syrup,layers,nuts,sticky,Turkish,flaky,pistachio
Cookie:chip,Santa,jar,crumbs,oven,monster,milk
Candy:Halloween,stranger,wrapper,hard,rainbow,store,cane
Cheesecake:New York,slice,factory,crust,creamy,strawberry,rich
Honey:bee,bear,sticky,golden,jar,tea,sweetheart
Gum:chew,bubble,shoe,mint,stick,blow,desk
Milkshake:straw,diner,yard,thick,cherry,cold,blender
Brownie:fudge,square,pan,special,gooey,dark,walnuts
Cotton candy:fluffy,pink,carnival,cloud,stick,melt,circus

Creepy crawlies|gross,small,legs,scream,bug,ew,outside,squish
Spider:web,eight,hairy,corner,bite,radioactive,widow
Mosquito:itch,blood,summer,buzz,bite,slap,spray
Bee:honey,sting,buzz,yellow,queen,flower,hive
Ant:tiny,picnic,strong,line,hill,farm,colony
Butterfly:pretty,wings,cocoon,stomach,garden,net,colorful
Cockroach:kitchen,survive,nuclear,fast,motel,crunch,dirty
Fly:swat,soup,buzz,garbage,annoying,wall,wings
Scorpion:sting,tail,desert,claws,poison,pinch,zodiac
Worm:apple,dirt,fishing,wiggle,slimy,bird,hook
Snail:slow,shell,slime,trail,French,garlic,garden
Bat:cave,night,vampire,upside,wings,blind,echo
Rat:cheese,sewer,tail,trap,snitch,plague,New York

Caught doing it|embarrassing,loud,awkward,everybody,funny,oops,sound,stop
Snoring:sleep,loud,nose,husband,night,couch,elbow
Sneezing:tissue,bless,nose,cold,allergies,pepper,spray
Farting:smell,elevator,silent,beans,blame,gas,dog
Crying:tears,onions,movie,sad,baby,tissue,breakup
Dancing:club,moves,feet,wedding,music,TikTok,floor
Singing:shower,car,voice,notes,microphone,loud,church
Lying:nose,truth,politician,pants,sweat,excuse,court
Flirting:wink,bar,smile,crush,texting,phone number,eyes
Gossiping:whisper,secrets,barber,tea,neighbors,rumor,aunt
Sleepwalking:zombie,night,arms,pajamas,fridge,dream,hallway
Burping:soda,baby,beer,rude,table,belch,contest
Yawning:tired,contagious,mouth,bored,morning,meeting,stretch

Famous places|tourist,photo,travel,crowded,landmark,visit,postcard,bucket list
Eiffel Tower:Paris,metal,tall,romantic,France,elevator,proposal
Pyramids:Egypt,triangle,mummy,sand,ancient,camels,tomb
Statue of Liberty:torch,green,New York,crown,island,France,freedom
Hollywood:sign,stars,movies,hills,fame,Oscars,actors
Las Vegas:casino,neon,desert,wedding,Elvis,strip,secret
Great Wall:China,long,bricks,space,steps,ancient,walk
Niagara Falls:water,barrel,Canada,honeymoon,mist,loud,poncho
Mount Everest:climb,cold,tallest,snow,oxygen,Nepal,frozen
Disneyland:mouse,castle,rides,lines,expensive,kids,parade
Dubai:gold,skyscraper,malls,luxury,desert,rich,palm
Venice:canals,gondola,Italy,masks,sinking,pigeons,romantic
Times Square:ball,billboards,New York,lights,midnight,mascots,taxis

Cops and robbers|crime,police,guilty,trouble,movie,night,run,law
Bank robber:mask,vault,money,note,getaway,bags,gun
Detective:clues,magnifying,coat,pipe,mystery,notebook,badge
Prison:bars,visit,tunnel,cell,orange,food,tattoo
Handcuffs:wrists,click,metal,arrest,key,Houdini,behind
Escape car:driver,fast,engine,tires,chase,alley,waiting
Lawyer:suit,objection,expensive,argue,billboard,talk,phone
Judge:gavel,robe,order,court,bench,wig,sentence
Fingerprints:ink,powder,glove,unique,touch,ten,smudge
Alibi:excuse,home,proof,story,witness stand,asleep,elsewhere
Snitch:rat,tell,stitches,secret,whisper,wire,friend
Reward:poster,cash,wanted,found,dead,lost,dog
Mugshot:camera,height,sideways,numbers,face,celebrity,bad hair
`;

const parse = (block) => { const [head, ...rows] = block.split('\n'), [name, soft] = head.split('|'); return { name, soft: soft.split(','), words: rows.map((r) => { const [w, c] = r.split(':'); return { w, clues: c.split(',') }; }) }; };
export const TOPICS = RAW.trim().split('\n\n').map(parse);
// When a computer has run out of better ideas
export const VAGUE = ['Classic', 'Popular', 'Nice one', 'Obvious', 'Love it', 'Hmm', 'Common', 'Special', 'You know', 'Everywhere', 'Memories', 'Interesting', 'Old school', 'Not for me', 'Overrated', 'My favorite', 'Easy one', 'Been there', 'Expensive', 'No comment', 'Ask my cousin', 'Trust me', 'Next question', 'Good times', 'Depends', 'Sometimes', 'Every weekend', 'Seen it', 'Obviously', 'Whatever', 'It is what it is'];

export const LONGEST = 18; // letters in a clue
const plain = (t) => t.toLowerCase().normalize('NFD').replace(/[^a-z0-9؀-ۿ ]+/g, '').replace(/\s+/g, ' ').trim(), one = (t) => (t.length > 3 && t.endsWith('es') && /(s|x|z|ch|sh)es$/.test(t) ? t.slice(0, -2) : t.length > 3 && t.endsWith('s') && !t.endsWith('ss') ? t.slice(0, -1) : t);
const parts = (t) => plain(t).split(' ').map(one);
// Two clues that are the same word, give or take the ending
export const same = (a, b) => { const x = parts(a).join(''), y = parts(b).join(''); return x || y ? x === y : a === b; };
export const near = (a, b) => { const x = parts(a).join(''), y = parts(b).join(''), n = Math.min(x.length, y.length); return same(a, b) || (n >= 4 && Math.abs(x.length - y.length) <= 3 && x.slice(0, Math.max(4, n - 1)) === y.slice(0, Math.max(4, n - 1))); };
// The word on the list that a clue gives away, or ''. It is the same for everybody, so being told no never says who is faking.
// Stretching the end (Pizzasss, Tacooo) doesn't hide it.
export const onList = (t, words) => [t, t.replace(/(.)\1+\s*$/i, '$1$1'), t.replace(/(.)\1+\s*$/i, '$1'), t.replace(/s+\s*$/i, '')].reduce((hit, x) => hit || listed(x, words), '');
function listed(t, words) {
  const p = parts(t), all = p.join(''); for (const w of words) if (parts(w).join('') === all) return w;
  for (const w of words) for (const q of parts(w)) if (q.length > 3 && p.includes(q)) return w; return '';
}
export const tidy = (t) => (typeof t === 'string' ? [...t.replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').replace(/\s+/g, ' ').trim()].slice(0, LONGEST).join('').trim() : '');
