import { buildCamp1788 } from './camp1788.js';
import { buildCommandTent } from './commandTent.js';
import { buildCrossSection } from './crossSection.js';
import { buildCalibrationRoom } from './calibrationRoom.js';
import { buildControlRoom } from './controlRoom.js';
import { buildGhostArmyWorld } from './ghostArmyWorld.js';
import { buildCzechBorderWorld } from './czechBorderWorld.js';
import { buildBedroomJack } from './bedroomJack.js';
import { buildSleepBedroom } from './sleepBedroom.js';
import { buildDreamVoid } from './dreamVoid.js';
import { buildAncientTree } from './ancientTree.js';

export function getOrBuildSet(setName = 'camp1788', setOpts = {}, cache = null) {
  const key = `${setName}|${JSON.stringify(setOpts)}`;
  if (cache && cache.has(key)) return cache.get(key);

  let setGroup;
  switch (setName) {
    case 'sleepBedroom':
      setGroup = buildSleepBedroom(setOpts);
      break;
    case 'dreamVoid':
      setGroup = buildDreamVoid(setOpts);
      break;
    case 'ancientTree':
      setGroup = buildAncientTree(setOpts);
      break;
    case 'czechBorderWorld':
      setGroup = buildCzechBorderWorld(setOpts);
      break;
    case 'bedroomJack':
      setGroup = buildBedroomJack(setOpts);
      break;
    case 'ghostArmyWorld':
      setGroup = buildGhostArmyWorld(setOpts);
      break;
    case 'commandTent':
      setGroup = buildCommandTent(setOpts);
      break;
    case 'crossSection':
      setGroup = buildCrossSection(setOpts);
      break;
    case 'calibrationRoom':
      setGroup = buildCalibrationRoom(setOpts);
      break;
    case 'controlRoom':
      setGroup = buildControlRoom(setOpts);
      break;
    case 'camp1788':
    default:
      setGroup = buildCamp1788(setOpts);
      break;
  }

  if (cache) cache.set(key, setGroup);
  return setGroup;
}
