// The six stops on the cigar map. Column numbers are tiles; row 13 is the ground line.
import { T, TILE } from './const.js';
import { Builder } from './level.js';

function fields() {
  const b = new Builder('Tobacco Fields', 'fields', 212, 'Sunshine, big green leaves and your first smoke rings.');
  b.coins(9, 11, 3);
  b.row(15, 9, 'C').row(19, 9, 'BPBCB').row(21, 5, 'C');
  b.e('ASH', 23);
  b.tube(28, 2).e('ASH', 33).tube(37, 3).e('ASH', 41, 43).tube(47, 4);
  b.coins(30, 9, 3).coins(40, 8, 4);
  b.gold(48, 4);                                   // above the tall tube
  b.row(52, 9, 'h');
  b.gap(57, 3).arc(56, 8, 5);
  b.row(63, 9, 'BSB').e('ASH', 70, 72, 74, 76);
  b.g(80, 92, 10).coins(82, 9, 4).e('BEETLE', [88, 9]);
  b.row(84, 6, 'BMB');
  b.gap(93, 4).arc(92, 7, 6);
  b.g(97, 100, 11);
  b.cp(105);
  b.row(110, 9, 'BGB').e('ASH', 116, 118, 120, 124, 126).e('BEETLE', 122);
  b.coins(114, 11, 12);
  b.row(131, 9, 'CCC').row(132, 5, 'L');
  b.tube(137, 2, true).tube(143, 3, true);
  b.gold(140, 11);                                 // tucked between the worms
  b.gap(149, 10).mover(149, 10, 3, 3, 0, 260).mover(155, 9, 3, 2, 0, 240, 0.5);
  b.coins(152, 6, 5);
  b.row(163, 9, 'BPB').e('MOTH', [168, 8], [172, 7]).e('ASH', 170);
  b.row(168, 5, '====').gold(170, 3);
  b.stairs(180, 5, 1).g(185, 186, 8).stairs(187, 5, -1);
  b.goal(199);
  return b.done();
}

function barn() {
  const b = new Builder('The Curing Barn', 'barn', 216, 'Leaves hang from the rafters. So do the moths.');
  b.coins(8, 11, 4);
  b.row(13, 9, '=====').row(20, 6, '====').coins(20, 5, 4).e('ASH', 18);
  b.row(26, 9, 'BPB').e('MOTH', [30, 8]);
  b.spring(35).coins(35, 5, 1).coins(35, 7, 1);
  b.row(37, 4, '======').gold(41, 2).coins(38, 3, 2);
  b.e('BEETLE', 42).e('ASH', 45);
  b.gap(50, 4).row(51, 9, '==');
  b.g(58, 66, 11).e('ASH', [62, 10], [64, 10]);
  b.row(60, 7, 'CBCBC');
  b.gap(70, 12).row(71, 11, '==').row(75, 9, '==').row(79, 7, '===').coins(71, 10, 2).coins(75, 8, 2).coins(79, 6, 3);
  b.e('MOTH', [78, 10]);
  b.g(82, 90, 10);
  b.row(84, 6, 'BXB').e('ASH', 94, 96, 98).tube(101, 3).e('BEETLE', 106, 108);
  b.fill(110, 11, 110, 12, T.BRICK).fill(112, 9, 112, 12, T.BRICK);
  b.cp(117);
  b.row(122, 9, 'BJB').e('MOTH', [126, 7], [131, 6]);
  b.gap(134, 18).row(138, 10, '==').row(143, 8, '==').row(148, 10, '==').coins(135, 5, 16);
  b.gold(144, 2);
  b.g(152, 160, 11).tube(155, 2, true, 11);
  b.row(164, 9, 'BBMBB').row(166, 5, 'C').e('ASH', 165, 167).e('MOTH', [172, 9]);
  b.mover(174, 11, 3, 0, -7, 280).g(177, 184, 4).fill(177, 7, 184, 12, T.EMPTY).fill(177, 5, 184, 6, T.GROUND);
  b.coins(178, 3, 6).gold(183, 11);
  b.fill(184, 4, 184, 8, T.GROUND);
  b.e('BEETLE', 180);
  b.stairs(190, 4, 1);
  b.goal(203);
  return b.done();
}

function factory() {
  const b = new Builder('The Rolling Room', 'factory', 224, 'Moving belts, rolling presses and very sharp cutters.');
  b.row(10, 9, 'CPC').coins(8, 11, 6);
  b.conv(16, 25, 1).e('ASH', 24, 27);
  b.coins(17, 10, 8);
  b.tube(30, 2);
  b.conv(34, 43, -1).cutter(38, 3, 8).e('ASH', 45);
  b.gap(48, 6).mover(48, 11, 3, 3, 0, 220);
  b.row(57, 9, 'BSB').e('BEETLE', 60, 62);
  b.spring(66).g(68, 74, 8).coins(69, 7, 5).e('ASH', [72, 7]);
  b.row(70, 4, 'CC').gold(66, 2);
  b.conv(78, 90, 1).cutter(82, 3, 8, 170).cutter(87, 3, 8, 170, 0.5).coins(80, 11, 9);
  b.gap(92, 4).row(93, 9, '==');
  b.cp(100);
  b.tube(104, 3, true).tube(110, 4, true).row(107, 6, 'P');
  b.gold(108, 12);
  b.gap(116, 14).mover(116, 11, 3, 0, -5, 240).mover(121, 7, 3, 0, 5, 240).mover(126, 11, 3, 0, -5, 240).coins(117, 4, 11);
  b.e('MOTH', [133, 7], [137, 8]).conv(132, 146, -1).e('BEETLE', 144, 146);
  b.row(136, 9, 'BGB').cutter(142, 3, 8, 200);
  b.g(150, 153, 11).g(154, 157, 9).g(158, 162, 7).coins(158, 6, 5);
  b.gap(163, 7).mover(164, 7, 3, 2, 0, 200);
  b.g(170, 174, 9).e('ASH', [172, 8]);
  b.spring(178).row(177, 4, 'BLB').gold(182, 3);
  b.conv(184, 194, 1).cutter(188, 3, 8, 160).e('ASH', 190, 192);
  b.stairs(197, 5, 1);
  b.goal(211);
  return b.done();
}

function humidor() {
  const b = new Builder('The Humidor', 'humidor', 226, 'Dark cedar halls. Keep your tip lit to see the way.');
  b.fill(6, 0, 212, 1, T.HARD);
  b.row(9, 9, 'BPB').e('ASH', 14, 16);
  b.fill(20, 11, 23, 12, T.HARD).fill(24, 9, 28, 12, T.HARD).coins(25, 8, 3).e('BEETLE', [27, 8]);
  b.fill(24, 2, 28, 4, T.HARD);
  b.cutter(33, 2, 9, 180).cutter(37, 2, 9, 180, 0.33).cutter(41, 2, 9, 180, 0.66).coins(32, 11, 11);
  b.gold(26, 6);
  b.tube(46, 3, true).row(50, 9, 'CMC').e('ASH', 51, 53);
  b.ember(56, 6).row(57, 10, '=').row(60, 9, '=').arc(56, 7, 6);
  b.fill(66, 2, 74, 8, T.HARD).e('BEETLE', 70, 73).coins(67, 11, 7);
  b.row(78, 9, 'BSB').e('ASH', 82, 84, 86, 88);
  b.fill(90, 8, 90, 12, T.BRICK).fill(91, 8, 91, 8, T.BRICK).gold(92, 11).fill(94, 8, 94, 12, T.BRICK).fill(92, 8, 93, 8, T.BRICK);
  b.row(96, 9, 'C');
  b.cp(101);
  b.row(106, 9, 'BJB');
  b.ember(111, 20).row(116, 10, '==').row(121, 8, '==').row(126, 10, '==').coins(112, 6, 18).e('MOTH', [119, 5], [125, 6]);
  b.gold(131, 3);
  b.fill(131, 5, 132, 5, T.HARD);
  b.spin(138, 9, 5, 0.035).e('ASH', 144, 146).tube(148, 2, true);
  b.spin(154, 9, 5, -0.04).coins(152, 12, 5);
  b.row(160, 9, 'BXB').e('BEETLE', 166, 168, 170).e('ASH', 172, 174);
  b.fill(176, 9, 176, 12, T.BRICK).fill(178, 7, 178, 12, T.BRICK).fill(180, 9, 180, 12, T.BRICK);
  b.ember(185, 8).mover(185, 11, 3, 5, 0, 240);
  b.cutter(197, 2, 9, 150).cutter(201, 2, 9, 150, 0.5);
  b.stairs(204, 4, 1).fill(208, 9, 208, 12, T.HARD);
  b.goal(215);
  return b.done();
}

function havana() {
  const b = new Builder('Havana Nights', 'havana', 232, 'Rooftops, clotheslines and moonlight over the sea wall.');
  b.coins(8, 11, 4).row(12, 9, 'CPC');
  b.gap(17, 3).g(20, 27, 11).e('ASH', [24, 10]).gap(28, 3).g(31, 38, 9).e('BEETLE', [36, 8]).coins(32, 8, 4);
  b.gap(39, 4).g(43, 47, 11).spring(45, 10).row(49, 4, '======').coins(49, 3, 6).gold(56, 2).g(48, 56, 13);
  b.e('ASH', 50, 52, 54);
  b.gap(58, 5).row(59, 10, '===').g(63, 70, 10).row(65, 6, 'BSB').e('MOTH', [68, 6], [72, 8]);
  b.gap(71, 14).row(72, 8, '===').row(77, 7, '===').row(82, 9, '==').coins(72, 7, 3).coins(77, 6, 3).e('MOTH', [80, 4]);
  b.g(85, 92, 11).tube(88, 2, true, 11);
  b.row(94, 9, 'BBGBB').e('ASH', 100, 102, 104, 106).e('BEETLE', 108, 110).coins(98, 11, 14);
  b.cp(116);
  b.gap(121, 3).g(124, 128, 11).gap(129, 3).g(132, 136, 9).gap(137, 3).g(140, 144, 7).coins(124, 10, 5).coins(132, 8, 5).coins(140, 6, 5);
  b.gold(147, 5).gap(145, 5);
  b.g(150, 158, 12).spring(156, 11).row(157, 5, '====').row(160, 4, 'L').e('ASH', [152, 11]);
  b.gap(161, 9).mover(161, 11, 3, 0, -6, 220).mover(166, 5, 3, 0, 6, 220).coins(162, 4, 7);
  b.g(170, 177, 10).row(172, 6, 'BPB').e('BEETLE', [175, 9]);
  b.gap(178, 12).row(179, 10, '==').row(182, 8, '==').row(185, 6, '==').row(188, 8, '=').e('MOTH', [186, 11]).gold(185, 3);
  b.g(190, 206, 13).e('ASH', 194, 196, 198).tube(200, 3, true);
  b.stairs(207, 5, 1);
  b.goal(220);
  return b.done();
}

function ashtray() {
  const b = new Builder('The Great Ashtray', 'ash', 210, 'El Cenizo waits at the bottom. Bring fire.');
  b.row(9, 9, 'BPB').ember(14, 4).arc(13, 8, 6).e('ASH', 21, 23);
  b.spin(27, 9, 5, 0.04).ember(33, 9).row(34, 11, '==').row(38, 9, '==').coins(34, 9, 2).coins(38, 7, 2);
  b.g(44, 50, 10).e('BEETLE', [47, 9], [49, 9]).row(46, 6, 'CSC');
  b.ember(51, 10).mover(51, 10, 3, 3, 0, 200).mover(57, 9, 3, 1, 0, 160, 0.5).gold(56, 4);
  b.cutter(65, 1, 10, 150).cutter(69, 1, 10, 150, 0.5).e('ASH', 74, 76);
  b.spin(79, 8, 6, -0.04).spin(86, 8, 6, 0.04).coins(78, 12, 10);
  b.tube(91, 3, true).gold(94, 12).tube(96, 3, true);
  b.cp(101);
  b.row(105, 9, 'BXB').e('ASH', 112, 114, 116).fill(118, 9, 118, 12, T.BRICK).fill(120, 7, 120, 12, T.BRICK).e('BEETLE', 123, 124);
  b.ember(127, 14).row(128, 11, '==').mover(131, 11, 2, 0, -5, 200).row(134, 7, '==').mover(137, 6, 2, 0, 5, 200).coins(134, 5, 2).gold(134, 2);
  b.row(145, 9, 'PJS').coins(143, 12, 6);
  // Boss arena
  b.fill(152, 9, 153, 12, T.HARD);
  b.row(158, 9, '===').row(170, 9, '===').row(164, 6, 'CPC');
  b.fill(180, 0, 181, 12, T.GATE);
  b.d.boss = { x: 172 * TILE, y: 13 * TILE, x0: 154 * TILE, x1: 180 * TILE, gate: [180, 181] };
  b.goal(196);
  return b.done();
}

// The island's six stops, then the ocean. The sea has its own engine in js/ocean and is open from the start.
export const LAND = 6, OCEAN = 6;
export const LEVELS = [fields(), barn(), factory(), humidor(), havana(), ashtray(), { name: 'The Big Blue', ocean: true, theme: 'sea', blurb: 'A giant ocean with jet skis, sub cars and a kraken. About 10 minutes.', gold: Array.from({ length: 6 }, () => ({})) }];
export const canPlay = (i, unlocked) => i === OCEAN || (i >= 0 && i < Math.min(unlocked, LAND));
