/// <reference types="bun" />
/// <reference lib="esnext" />
import { describe, expect, test } from 'bun:test';
import { makeProblem } from '../src/engine';
import { type SkillId, makeRng } from '../src/engine/core';
import { isCloseEstimate } from '../src/engine/estimation';

describe('"close to" only when the estimate is close', () => {
    test('within a quarter of the exact answer', () => {
        expect(isCloseEstimate(1022, 700)).toBe(false);
        expect(isCloseEstimate(255, 400)).toBe(false);
        expect(isCloseEstimate(912, 1000)).toBe(true);
    });
    const kinds: Array<[SkillId, string]> = [['est-2x2', 'round'], ['est-2x2', 'weeks'], ['dist-2x2', 'story']];
    for (const [skill, kind] of kinds) {
        test(`${skill}:${kind} check lines`, () => {
            let rough = 0;
            for (let seed = 1; seed <= 500; seed++) {
                for (const step of makeProblem(skill, makeRng(seed), kind).steps) {
                    if (/is rough/.test(step.en)) rough++;
                    const m = /^Check.*?([\d,]+), close to ([\d,]+) ✓/.exec(step.en);
                    if (!m) continue;
                    const [x, y] = [m[1]!, m[2]!].map(v => Number(v.replace(/,/g, ''))) as [number, number];
                    expect(Math.min(Math.abs(x - y) / x, Math.abs(x - y) / y)).toBeLessThanOrEqual(0.25);
                }
            }
            expect(rough).toBeGreaterThan(0);
        });
    }
});
