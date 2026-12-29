import {it,expect} from 'vitest'
import {fly} from './pilot'
import {blank} from '../src/game/progress'
it('crosses Emerald and defeats Guardian with input only',()=>{const g=fly(blank(),false,true);expect(g.state).toBe('clear')})
it('trials',()=>{const g=fly(blank(),true,true);expect(g.state).toBe('result')})
