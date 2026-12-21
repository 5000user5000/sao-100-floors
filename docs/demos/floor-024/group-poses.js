// Group photo poses (S37) in the terms of poses.js: what is given here replaces the standing gait pose.
//   sword: the sword is in the right hand (hand/blade as in moves.js: [forward, right, up] in metres and a direction);
//          without it both arms swing free from the shoulder (arms.right / arms.left: swing, bend, out, curl in degrees).
//   twist, lean, nod: degrees, as in the gait. right/left: a foot [forward, up, right, pitch, toes out, toe bend].
//   freeHand: where the empty left hand rests, on the chest ([forward, right, up]); freeCurl: how far it is closed.
// The picture's left companion stands on the leader's right hand, so a sword that points to the middle points left (r < 0).
// Original poses for this game (pose-sheet.png, design A, C, D); B (back to back) waits for its drawing.

const still = [0,0,0,0,0,0];

export const groupPoses = [
  // raise: how far the swords reach above the heads, so the half shot takes in where the tips meet.
  {id:'cross',name:'劍尖交叉',raise:.5,
    bySlot:{
      // The hand stays on the outer side of the head, so the arm never sweeps the hair over the face.
      left:{sword:true,twist:-12,lean:-2,nod:-3,hand:[.06,.14,1.62],blade:[.1,-.78,.62],freeHand:[.12,-.28,.95],freeCurl:30},
      center:{sword:true,twist:0,lean:-3,nod:-4,hand:[.08,.1,1.74],blade:[.12,0,1],freeHand:[.14,-.3,.98],freeCurl:35},
      right:{sword:true,twist:12,lean:-2,nod:-3,hand:[.06,.26,1.6],blade:[.1,.78,.62],freeHand:[.12,-.28,.95],freeCurl:30}
    }},
  {id:'peace',name:'比 V 加揮手',
    bySlot:{
      // Waves with the right hand high beside the head.
      left:{twist:-10,nod:-2,arms:{right:{swing:8,bend:42,out:150,curl:4},left:{swing:-4,bend:10,out:10,curl:20}}},
      // A V beside the face, the other hand at the hip.
      center:{twist:0,nod:-3,arms:{right:{swing:40,bend:122,out:36,curl:30},left:{swing:-10,bend:70,out:38,curl:40}}},
      // Both hands up in a V beside the shoulders, clear of the chin, the head a little to one side.
      right:{twist:10,nod:4,arms:{right:{swing:44,bend:104,out:30,curl:30},left:{swing:44,bend:104,out:30,curl:30}}}
    }},
  {id:'signature',name:'招牌架式',
    byHero:{
      // The black swordsman: sword up beside him, the left hand open towards the camera, kept in front so it never reaches a neighbour.
      kirito:{sword:true,twist:12,lean:2,nod:-3,hand:[.16,.28,1.42],blade:[.08,.05,1],freeHand:[.42,-.16,1.12],freeCurl:8,
        right:[.02,0,.06,0,12,0],left:[.06,0,-.06,0,-8,0]},
      // The rapier held out low and forward; a short step so the skirt hangs clear of the knees.
      asuna:{sword:true,twist:22,lean:5,nod:-2,hips:[.02,-.05],hand:[.42,.22,1.12],blade:[.86,.06,-.18],freeHand:[.1,-.34,1.0],freeCurl:20,
        right:[.12,0,.04,0,18,0],left:[-.08,0,-.04,0,-10,0]},
      // The sword high and slanting out over her sword side, weight low on a wide stance, the free hand forward.
      yuuki:{sword:true,twist:10,lean:6,nod:-2,hips:[0,-.07],hand:[.3,.3,1.4],blade:[.35,.45,.82],freeHand:[.32,-.36,1.1],freeCurl:5,
        right:[.14,0,.08,0,16,0],left:[-.1,0,-.1,0,-14,0]}
    }}
];

// The pose of one hero in one set, or null.
export const poseFor = (set, id, slot) => set.byHero?.[id] ?? set.bySlot?.[slot] ?? null;
export const standing = {right:still,left:still};
