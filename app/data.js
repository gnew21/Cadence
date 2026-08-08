/* ============ CADENCE — exercise database & demo data ============ */
const EQUIP = { bb:'Barbell', db:'Dumbbells', kb:'Kettlebell', cb:'Cable', mc:'Machines', bw:'Bodyweight', bd:'Bands', bench:'Bench' };

const EXDB = [
  // ---- Squat pattern
  {id:'goblet_squat', name:'Goblet Squat', pattern:'Squat', muscles:['Quads','Glutes','Core'], equip:['db','kb'], level:1, avoid:['knee'],
    cues:['Hold the weight at your chest, elbows tucked','Sit down between your heels, chest proud','Drive the floor away, knees tracking over toes'],
    prog:'back_squat', reg:'box_squat'},
  {id:'box_squat', name:'Box Squat (Bodyweight)', pattern:'Squat', muscles:['Quads','Glutes'], equip:['bw'], level:1, avoid:[],
    cues:['Reach hips back to the box','Light touch — no plopping','Stand tall without rocking'], prog:'goblet_squat', reg:null},
  {id:'back_squat', name:'Barbell Back Squat', pattern:'Squat', muscles:['Quads','Glutes','Core'], equip:['bb'], level:2, avoid:['knee','back'],
    cues:['Bar over mid-foot, brace before you descend','Break at hips and knees together','Stand up hard, squeeze glutes at the top'],
    prog:null, reg:'goblet_squat'},
  {id:'leg_press', name:'Leg Press', pattern:'Squat', muscles:['Quads','Glutes'], equip:['mc'], level:1, avoid:['knee'],
    cues:['Feet mid-platform, hip width','Lower under control to 90°','Push through whole foot, don’t lock knees hard'], prog:'back_squat', reg:null},
  // ---- Hinge pattern
  {id:'rdl_db', name:'Dumbbell Romanian Deadlift', pattern:'Hinge', muscles:['Hamstrings','Glutes','Back'], equip:['db'], level:1, avoid:['back'],
    cues:['Soft knees, push hips back','Dumbbells slide down your thighs','Feel the hamstring stretch, then stand tall'], prog:'rdl_bb', reg:'glute_bridge'},
  {id:'rdl_bb', name:'Barbell Romanian Deadlift', pattern:'Hinge', muscles:['Hamstrings','Glutes','Back'], equip:['bb'], level:2, avoid:['back'],
    cues:['Hips back, bar close to legs','Flat back, lats tight','Drive hips through to finish'], prog:null, reg:'rdl_db'},
  {id:'glute_bridge', name:'Glute Bridge', pattern:'Hinge', muscles:['Glutes','Hamstrings'], equip:['bw'], level:1, avoid:[],
    cues:['Heels close to hips','Tuck ribs, squeeze glutes to lift','Pause 1s at the top'], prog:'hip_thrust', reg:null},
  {id:'hip_thrust', name:'Barbell Hip Thrust', pattern:'Hinge', muscles:['Glutes','Hamstrings'], equip:['bb','bench'], level:2, avoid:['hip'],
    cues:['Shoulders on bench, bar over hips','Chin tucked, ribs down','Full lockout — squeeze hard at top'], prog:null, reg:'glute_bridge'},
  {id:'kb_swing', name:'Kettlebell Swing', pattern:'Hinge', muscles:['Glutes','Hamstrings','Core'], equip:['kb'], level:2, avoid:['back'],
    cues:['Hike the bell back high between thighs','Snap hips forward — arms are ropes','Let it float, don’t lift with shoulders'], prog:null, reg:'rdl_db'},
  // ---- Lunge / single leg
  {id:'split_squat', name:'Split Squat', pattern:'Lunge', muscles:['Quads','Glutes'], equip:['bw','db'], level:1, avoid:['knee'], uni:true,
    cues:['Long stance, back heel up','Drop the back knee straight down','Front foot flat — push through it'], prog:'rfe_split_squat', reg:null},
  {id:'rfe_split_squat', name:'Rear-Foot-Elevated Split Squat', pattern:'Lunge', muscles:['Quads','Glutes'], equip:['db','bench'], level:2, avoid:['knee'], uni:true,
    cues:['Back foot laces on the bench','Torso tall, slight forward lean is fine','Drive up through the front heel'], prog:null, reg:'split_squat'},
  {id:'walking_lunge', name:'Walking Lunge', pattern:'Lunge', muscles:['Quads','Glutes'], equip:['bw','db'], level:2, avoid:['knee'], uni:true,
    cues:['Step long enough that the front shin stays vertical','Knee kisses the floor','Push off the front leg to travel'], prog:null, reg:'split_squat'},
  {id:'step_up', name:'Dumbbell Step-Up', pattern:'Lunge', muscles:['Quads','Glutes'], equip:['db','bench'], level:1, avoid:['knee'], uni:true,
    cues:['Whole foot on the box','Push through the top leg — don’t bounce off the floor','Control the way down'], prog:'walking_lunge', reg:null},
  // ---- Horizontal push
  {id:'pushup', name:'Push-Up', pattern:'Push (Horizontal)', muscles:['Chest','Shoulders','Triceps'], equip:['bw'], level:2, avoid:['wrist','shoulder'],
    cues:['Hands under shoulders, body one straight line','Lower chest to the floor, elbows ~45°','Push the floor away'], prog:null, reg:'incline_pushup'},
  {id:'incline_pushup', name:'Incline Push-Up', pattern:'Push (Horizontal)', muscles:['Chest','Shoulders','Triceps'], equip:['bw','bench'], level:1, avoid:['wrist'],
    cues:['Hands on bench, body rigid','Chest to the edge of the bench','Squeeze at the top'], prog:'pushup', reg:null},
  {id:'db_bench', name:'Dumbbell Bench Press', pattern:'Push (Horizontal)', muscles:['Chest','Shoulders','Triceps'], equip:['db','bench'], level:1, avoid:['shoulder'],
    cues:['Feet planted, slight arch','Lower to the outside of your chest','Press up and slightly together'], prog:'bb_bench', reg:'incline_pushup'},
  {id:'bb_bench', name:'Barbell Bench Press', pattern:'Push (Horizontal)', muscles:['Chest','Shoulders','Triceps'], equip:['bb','bench'], level:2, avoid:['shoulder'],
    cues:['Grip just outside shoulders','Bar to lower chest, elbows ~45°','Press back over your eyes'], prog:null, reg:'db_bench'},
  {id:'chest_press_mc', name:'Machine Chest Press', pattern:'Push (Horizontal)', muscles:['Chest','Shoulders','Triceps'], equip:['mc'], level:1, avoid:[],
    cues:['Handles level with mid-chest','Full range without shoulders rolling forward','Smooth tempo'], prog:'db_bench', reg:null},
  // ---- Vertical push
  {id:'db_ohp', name:'Dumbbell Shoulder Press', pattern:'Push (Vertical)', muscles:['Shoulders','Triceps'], equip:['db'], level:1, avoid:['shoulder'],
    cues:['Ribs down, glutes tight','Press to full lockout overhead','Lower to ear height under control'], prog:'bb_ohp', reg:null},
  {id:'bb_ohp', name:'Barbell Overhead Press', pattern:'Push (Vertical)', muscles:['Shoulders','Triceps','Core'], equip:['bb'], level:2, avoid:['shoulder'],
    cues:['Bar on front delts, elbows slightly forward','Head through at the top','Squeeze glutes — no leaning back'], prog:null, reg:'db_ohp'},
  {id:'lateral_raise', name:'Lateral Raise', pattern:'Push (Vertical)', muscles:['Shoulders'], equip:['db','cb'], level:1, avoid:[],
    cues:['Lead with the elbows','Raise to shoulder height only','Slow on the way down'], prog:null, reg:null},
  // ---- Horizontal pull
  {id:'db_row', name:'Single-Arm Dumbbell Row', pattern:'Pull (Horizontal)', muscles:['Back','Biceps'], equip:['db','bench'], level:1, avoid:[], uni:true,
    cues:['Hand and knee on bench, flat back','Pull elbow to your hip pocket','Squeeze the shoulder blade'], prog:'bb_row', reg:null},
  {id:'bb_row', name:'Barbell Bent-Over Row', pattern:'Pull (Horizontal)', muscles:['Back','Biceps'], equip:['bb'], level:2, avoid:['back'],
    cues:['Hinge to ~45°, bar under shoulders','Pull to lower ribs','No torso bounce'], prog:null, reg:'db_row'},
  {id:'seated_row', name:'Seated Cable Row', pattern:'Pull (Horizontal)', muscles:['Back','Biceps'], equip:['cb','mc'], level:1, avoid:[],
    cues:['Chest tall, shoulders down','Pull handle to belly button','Let the blades glide forward on release'], prog:'bb_row', reg:null},
  // ---- Vertical pull
  {id:'lat_pulldown', name:'Lat Pulldown', pattern:'Pull (Vertical)', muscles:['Back','Biceps'], equip:['cb','mc'], level:1, avoid:[],
    cues:['Grip just outside shoulders','Pull the bar to your collarbone','Elbows down and back — no swinging'], prog:'assisted_pullup', reg:null},
  {id:'assisted_pullup', name:'Assisted Pull-Up', pattern:'Pull (Vertical)', muscles:['Back','Biceps'], equip:['mc','bd'], level:2, avoid:['shoulder'],
    cues:['Full hang to start each rep','Chin over the bar','Control the lower — 2s down'], prog:'pullup', reg:'lat_pulldown'},
  {id:'pullup', name:'Pull-Up', pattern:'Pull (Vertical)', muscles:['Back','Biceps','Core'], equip:['bw'], level:3, avoid:['shoulder'],
    cues:['Squeeze the bar, brace core','Drive elbows to your ribs','Full extension at the bottom'], prog:null, reg:'assisted_pullup'},
  // ---- Core
  {id:'plank', name:'Plank', pattern:'Core', muscles:['Core'], equip:['bw'], level:1, avoid:[], time:true,
    cues:['Forearms down, body one line','Squeeze glutes, tuck ribs','Breathe — don’t hold your breath'], prog:'plank_reach', reg:null},
  {id:'plank_reach', name:'Plank Shoulder Tap', pattern:'Core', muscles:['Core','Shoulders'], equip:['bw'], level:2, avoid:['wrist'],
    cues:['Feet wider for balance','Tap opposite shoulder','Hips stay dead still'], prog:null, reg:'plank'},
  {id:'deadbug', name:'Dead Bug', pattern:'Core', muscles:['Core'], equip:['bw'], level:1, avoid:[],
    cues:['Lower back pressed into the floor','Opposite arm and leg reach away','Exhale as you extend'], prog:null, reg:null},
  {id:'side_plank', name:'Side Plank', pattern:'Core', muscles:['Core','Obliques'], equip:['bw'], level:2, avoid:['shoulder'], time:true,
    cues:['Elbow under shoulder','Lift hips into one straight line','Stack or stagger the feet'], prog:null, reg:'plank'},
  {id:'cable_crunch', name:'Cable Crunch', pattern:'Core', muscles:['Core'], equip:['cb'], level:2, avoid:['back'],
    cues:['Kneel tall, rope by your ears','Crunch ribs to hips','Resist the way back up'], prog:null, reg:'deadbug'},
  // ---- Glute accessories
  {id:'hip_abduction', name:'Hip Abduction (Machine or Band)', pattern:'Glutes', muscles:['Glutes'], equip:['mc','bd'], level:1, avoid:[],
    cues:['Lean slightly forward for upper glutes','Push knees apart with control','Pause at the widest point'], prog:null, reg:null},
  {id:'cable_kickback', name:'Cable Glute Kickback', pattern:'Glutes', muscles:['Glutes'], equip:['cb'], level:1, avoid:[], uni:true,
    cues:['Hips square to the machine','Kick back and slightly up','Squeeze 1s, no arching back'], prog:null, reg:null},
  {id:'calf_raise', name:'Standing Calf Raise', pattern:'Calves', muscles:['Calves'], equip:['bw','db','mc'], level:1, avoid:['ankle'],
    cues:['Full stretch at the bottom','Rise to the very top of your toes','2s down every rep'], prog:null, reg:null},
];

const RUN_TYPES = {
  easy:      {name:'Easy Run', badge:'EASY', desc:'Conversational pace — you should be able to chat the whole way.', color:'aqua'},
  tempo:     {name:'Tempo Run', badge:'TEMPO', desc:'Comfortably hard — a pace you could hold for ~40 min on a good day.', color:'orange'},
  intervals: {name:'Interval Session', badge:'SPEED', desc:'Short fast reps with recovery jogs. Builds speed and running economy.', color:'red'},
  long:      {name:'Long Run', badge:'LONG', desc:'Slow and steady. The weekly engine-builder — pace does not matter.', color:'blue'},
  recovery:  {name:'Recovery Jog', badge:'RECOV', desc:'Very easy, short. Blood flow, not fitness.', color:'green'},
};

/* Onboarding option sets */
const GOALS = [
  {id:'tone',    label:'Build muscle & tone', icon:'💪'},
  {id:'strength',label:'Get stronger', icon:'🏋️'},
  {id:'fatloss', label:'Lose fat & feel fit', icon:'🔥'},
  {id:'run5k',   label:'Run my first 5k', icon:'🎽'},
  {id:'runfast', label:'Get faster at running', icon:'⚡'},
  {id:'balance', label:'Balance gym + running', icon:'⚖️'},
];
const FOCUS = [
  {id:'hybrid', label:'Hybrid — gym + running', desc:'Blend strength sessions and runs across your week'},
  {id:'gym',    label:'Gym only', desc:'Strength-focused program, optional walking'},
  {id:'run',    label:'Running only', desc:'Structured run week with optional core work'},
];
const INJURY_OPTS = [
  {id:'knee', label:'Knees'}, {id:'back', label:'Lower back'}, {id:'shoulder', label:'Shoulders'},
  {id:'ankle', label:'Ankles'}, {id:'hip', label:'Hips'}, {id:'wrist', label:'Wrists'},
];
const EQUIP_OPTS = [
  {id:'full',  label:'Full gym', desc:'Barbells, dumbbells, machines, cables', set:['bb','db','kb','cb','mc','bw','bd','bench']},
  {id:'basic', label:'Basic gym / home setup', desc:'Dumbbells, bands, a bench', set:['db','kb','bw','bd','bench']},
  {id:'none',  label:'No equipment', desc:'Bodyweight only', set:['bw']},
];
const EXPERIENCE = [
  {id:1, label:'New to training', desc:'Less than 6 months of consistent training'},
  {id:2, label:'Getting back into it', desc:'Trained before, restarting now'},
  {id:3, label:'Experienced', desc:'1+ years of consistent training'},
];
const TIERS = [
  {id:'basic', name:'Basic', price:'$9.99/wk', tag:'Self-guided',
    feats:['Personalised weekly program','Program auto-updates','Weekly progress tracking','Customise sessions yourself']},
  {id:'personal', name:'Personal', price:'$24.99/wk', tag:'Most popular',
    feats:['Everything in Basic','Unlimited program variety','Message your coach, ask questions','Weekly updates based on your achievements','Full exercise library + watch data']},
  {id:'coaching', name:'Coaching', price:'$59.99/wk', tag:'1-on-1',
    feats:['Everything in Personal','Send form videos for coach analysis','Personal feedback on every session','Weekly video check-in with your coach']},
];

/* ============ Library taxonomy, swap reasons, integrations, community ============ */

/* Every muscle that appears in EXDB, grouped so the filter isn't a wall of chips. */
const MUSCLE_GROUPS = {
  'Lower body': ['Quads','Hamstrings','Glutes','Calves'],
  'Upper body': ['Chest','Back','Shoulders','Biceps','Triceps'],
  'Core':       ['Core','Obliques'],
};
const ALL_MUSCLES = Object.values(MUSCLE_GROUPS).flat();

const LIB_SORTS = [
  {id:'pattern', label:'Movement pattern'},
  {id:'muscle',  label:'Muscle targeted'},
  {id:'name',    label:'A–Z'},
  {id:'level',   label:'Easiest first'},
];

/* Why someone swapped. These drive future programming, so they're specific. */
const SWAP_REASONS = [
  {id:'equipment',  label:'Equipment was taken or missing', effect:'We’ll prefer alternatives when the gym is busy.'},
  {id:'discomfort', label:'It felt uncomfortable',          effect:'We’ll deprioritise this and watch the pattern.'},
  {id:'too_hard',   label:'Too hard right now',             effect:'We’ll drop to the regression next time.'},
  {id:'too_easy',   label:'Too easy',                       effect:'We’ll move you up to the progression.'},
  {id:'dislike',    label:'Just don’t enjoy it',            effect:'We’ll show it less often.'},
  {id:'confidence', label:'Not confident with the technique',effect:'We’ll add cues and an easier version first.'},
  {id:'time',       label:'Takes too long to set up',       effect:'We’ll favour quicker setups.'},
];

/* Removing is a bigger decision — the coach gets told. */
const REMOVE_REASONS = [
  {id:'pain',       label:'It causes pain',                  flag:true},
  {id:'injury',     label:'Aggravates an existing injury',   flag:true},
  {id:'unsafe',     label:'I don’t feel safe doing it',      flag:true},
  {id:'no_access',  label:'I never have access to it',       flag:false},
  {id:'dislike',    label:'I really dislike it',             flag:false},
  {id:'medical',    label:'Advised against it (medical)',    flag:true},
];

const INTEGRATIONS = [
  {id:'strava', name:'Strava',       blurb:'Auto-import runs, rides and walks',    colour:'#FC4C02', kinds:['run']},
  {id:'garmin', name:'Garmin Connect',blurb:'Runs, heart rate, sleep and steps',   colour:'#0090D2', kinds:['run','gym']},
  {id:'apple',  name:'Apple Watch',   blurb:'Workouts, heart rate, rings',          colour:'#A2AAAD', kinds:['run','gym']},
  {id:'file',   name:'Upload a file', blurb:'GPX, TCX or FIT from any device',      colour:'#8E6BFF', kinds:['run','gym'], manual:true},
];

/* ---- community ---- */
const COMMUNITY_GROUPS = [
  {id:'g_hybrid',  name:'Hybrid Crew',        emoji:'', icon:'bolt',  members:1284,
   blurb:'Gym plus running, all levels. Weekly session check-ins.', tags:['Hybrid','All levels']},
  {id:'g_5k',      name:'First 5k',           icon:'run',   members:842,
   blurb:'Couch to 5k and everyone chasing that first finish line.', tags:['Running','Beginner']},
  {id:'g_strength',name:'Strength Club',      icon:'lift',  members:967,
   blurb:'PB chasing, technique talk, and progressive overload.',    tags:['Gym','Intermediate']},
  {id:'g_morning', name:'5am Club',           icon:'clock', members:413,
   blurb:'Early risers keeping each other accountable before work.', tags:['Accountability']},
  {id:'g_students',name:'Uni Lifters',        icon:'user',  members:628,
   blurb:'Training around lectures, budgets and shared gyms.',       tags:['Students','Social']},
];

const COMMUNITY_CHALLENGES = [
  {id:'ch_aug', title:'August Consistency', desc:'Complete every planned session for 4 weeks', joined:512, days:31, progress:0.55},
  {id:'ch_100', title:'100km in a Month',   desc:'Run 100km across August, any pace',          joined:289, days:31, progress:0.34},
];

/* ============ Subscription tiers — one source of truth ============
 * Used by onboarding, the Profile plan picker and every upsell, so
 * the marketing copy can never drift from what the app actually gates. */

const TIER_ORDER = ['basic', 'personal', 'coaching'];

const TIER_DETAIL = {
  basic: {
    name:'Basic', price:'$9.99', per:'per week', tag:'Self-guided',
    line:'Everything you need to train properly on your own.',
    best:'Best if you know your way around a gym and just want the programming handled.',
  },
  personal: {
    name:'Personal', price:'$24.99', per:'per week', tag:'Most popular',
    line:'A coach in your pocket, and your watch data in one place.',
    best:'Best if you want someone to ask when you’re unsure, and you track runs elsewhere.',
  },
  coaching: {
    name:'Coaching', price:'$59.99', per:'per week', tag:'1-on-1',
    line:'Real coaching — your technique reviewed, and a call every week.',
    best:'Best if you’re working toward something specific, or coming back from injury.',
  },
};

/* Each row: what it is, why it matters, and which tiers get it. */
const TIER_FEATURES = [
  {group:'Your program', items:[
    {name:'Personalised weekly program', why:'Built from your goals, days, kit and injuries — not a template',
     tiers:['basic','personal','coaching']},
    {name:'Automatic weekly progression', why:'Weights and distances move as you log sessions',
     tiers:['basic','personal','coaching']},
    {name:'Missed-session reshuffle', why:'Your week rebuilds itself instead of falling apart',
     tiers:['basic','personal','coaching']},
    {name:'Swap and remove exercises', why:'With a reason, so future programs actually adjust',
     tiers:['basic','personal','coaching']},
    {name:'Recovery weeks built in', why:'Every fourth week backs off so you absorb the work',
     tiers:['basic','personal','coaching']},
  ]},
  {group:'Tracking', items:[
    {name:'GPS run tracker with splits', why:'Time, distance, pace and interval laps',
     tiers:['basic','personal','coaching']},
    {name:'Progress charts and personal bests', why:'Strength trend, pace trend, consistency',
     tiers:['basic','personal','coaching']},
    {name:'Community, groups and challenges', why:'Train alongside people doing the same thing',
     tiers:['basic','personal','coaching']},
    {name:'Strava, Garmin & Apple Watch', why:'Everything you record elsewhere lands here automatically',
     tiers:['personal','coaching']},
    {name:'Import GPX, TCX and FIT files', why:'Any watch, any app, no lock-in',
     tiers:['personal','coaching']},
  ]},
  {group:'Coaching', items:[
    {name:'Full exercise library', why:'All exercises with technique videos, cues and progressions',
     tiers:['personal','coaching']},
    {name:'Message your coach', why:'Ask anything, usually answered within a few hours',
     tiers:['personal','coaching']},
    {name:'Weekly program review by a human', why:'Your coach adjusts what the engine got wrong',
     tiers:['personal','coaching']},
    {name:'Form video analysis', why:'Send a clip from any exercise and get specific feedback',
     tiers:['coaching']},
    {name:'Weekly 1-on-1 video call', why:'30 minutes inside the app, every week',
     tiers:['coaching']},
    {name:'Priority replies', why:'Your messages go to the top of your coach’s queue',
     tiers:['coaching']},
  ]},
];

/** What you'd gain moving from one tier to another. */
function tierGains(from, to){
  return TIER_FEATURES.flatMap(g => g.items)
    .filter(f => f.tiers.includes(to) && !f.tiers.includes(from));
}
