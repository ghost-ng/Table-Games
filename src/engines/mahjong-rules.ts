import {evaluateAmerican} from './mahjong-american';
import {evaluateChinese} from './mahjong-chinese';
import type {WinInput,WinResult} from './mahjong-rule-types';
export type {WinInput,WinResult,RuleMeld} from './mahjong-rule-types';
export {getAmericanTargets,americanDistance,normalizeAmericanFace} from './mahjong-american';
export {chinesePayment} from './mahjong-chinese';
export {AMERICAN_CARD,getAmericanCardTargets} from '../data/mahjong-american-card';
export function evaluateWin(input:WinInput):WinResult {return input.variant==='american'?evaluateAmerican(input):evaluateChinese(input);}
