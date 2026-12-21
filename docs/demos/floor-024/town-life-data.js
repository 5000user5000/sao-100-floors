// Who walks where. Street ids come from world/city.json; `points` are map metres where no street runs (across the plaza).
// Full models: one route each. Crowd routes weight how many passers-by use each street.
export const walkers = [
  {file:'./folk_matron.glb',route:{id:'plaza-cross',points:[[-24,0],[-16,-9],[16,-9],[24,0]]},speed:1.05,start:6,lane:.9},
  {file:'./folk_elder.glb',route:{id:'east-street',points:[[22,0]],streets:['street-east']},speed:.8,start:30,lane:.8},
  {file:'./folk_porter.glb',route:{id:'dock-lane',streets:['lane-dock']},speed:1.15,start:60,lane:.6},
  {file:'./folk_merchant.glb',route:{id:'market-lane',streets:['lane-market']},speed:.9,start:8,lane:.7},
  {file:'./folk_fisher.glb',route:{id:'fish-lane',streets:['lane-fish']},speed:1,start:15,lane:.6}
];

// The crowd is drawn only near the player; the rest of the town keeps walking out of sight.
export const crowdRoutes = [
  {id:'plaza-cross',points:[[-24,0],[-16,-9],[16,-9],[24,0]],weight:70},
  {id:'plaza-ring',points:[[-13,-4],[13,-4],[13,-14],[-13,-14]],loop:true,weight:60},
  {streets:['street-west'],weight:45},{streets:['street-west-2']},
  {streets:['street-east'],weight:35},{streets:['street-east-2']},
  {streets:['street-north'],weight:30},{streets:['street-north-2']},
  {streets:['lane-market'],weight:60,dense:true},{streets:['lane-dock'],weight:70,dense:true},{streets:['lane-fish'],weight:45,dense:true},
  {streets:['lane-south'],weight:40,dense:true},{streets:['lane-north'],weight:40,dense:true},{streets:['lane-north-2'],weight:40,dense:true},
  {streets:['lane-east'],weight:30,dense:true},{streets:['lane-east-2'],weight:30,dense:true},
  // The bridges (and the street ends on either side of them) and the ground in front of the teleport gate: short, so they are dense.
  {id:'bridge-north',points:[[0,38],[0,62]],weight:45,dense:true},{id:'bridge-east',points:[[54,0],[78,0]],weight:45,dense:true},
  {id:'bridge-west',points:[[-38,0],[-70,0]],weight:45,dense:true},{id:'bridge-dock',points:[[-95,-18],[-95,-42]],weight:40,dense:true},
  {id:'portal-front',points:[[-2,9],[16,9]],weight:60,dense:true}
];

// How many show at once: the laptop draws more than the phone, the budget stays the same.
export const crowdCap = {laptop:30,phone:10};
export const crowdPool = 110;
export const crowdModels = {laptop:['crowd_f1','crowd_f2','crowd_m1','crowd_m2'],phone:['crowd_f1','crowd_m1']};
