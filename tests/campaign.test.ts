import {it,expect} from 'vitest'
import {fly} from './pilot'
import {blank} from '../src/game/progress'
it('crosses Emerald and defeats Guardian with input only',()=>{const g=fly(blank(),false,false);expect(g.state).toBe('clear')})
it('trials',()=>{const g=fly(blank(),true,false);expect(g.state).toBe('result')})
it('intercepts the patrol, clears guards, sabotages engines and escapes',()=>{const g=fly({...blank(),region:1,reach:1},false,false);expect(g.s.flags).toContain('recorder');expect(g.state).toBe('clear')})
it('survives Stormbelt without purchases',()=>{const g=fly({...blank(),region:2,reach:2},false,false);expect(g.state).toBe('clear')})
it('chases Leviathan, destroys siphons, overloads core, finishes',()=>{const g=fly({...blank(),region:3,reach:3},false,false);expect(g.phase).toBe(3);expect(g.state).toBe('ending');expect(g.s.won).toBe(true)})
