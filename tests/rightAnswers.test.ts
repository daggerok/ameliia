/// <reference types="bun" />
/// <reference lib="esnext" />
import { describe, expect, test } from 'bun:test';
import { makeProblem } from '../src/engine';
import { type Problem, type SkillId, makeRng, sameAnswer } from '../src/engine/core';
import { BLANKS } from '../src/engine/scienceWords';
import { readTyped, retype, tidyTyped } from '../src/engine/typed';

// A right answer is never marked wrong: every task here is answered in all the ways that are right

const N = 1500;
const each = (skill: SkillId, kind: string, f: (p: Problem) => void) => { for (let seed = 1; seed <= N; seed++) f(makeProblem(skill, makeRng(seed), kind)); };
const n = (p: Problem, k: string) => Number(p.data[k]);
// every number a task may call compatible: a basic fact of d (d × 1 to d × 9) with zeros; the closest ones to x
const closestFacts = (x: number, d: number, zeros: number[]) => {
    const facts = zeros.flatMap(z => [1, 2, 3, 4, 5, 6, 7, 8, 9].map(k => d * k * 10 ** z));
    const best = Math.min(...facts.map(f => Math.abs(f - x)));
    return Array.from(new Set(facts.filter(f => Math.abs(f - x) === best)));
};

describe('a right answer is never marked wrong', () => {
    test('the missing partial products are right in either order, a lost or an extra zero is not', () => {
        each('mult-2x2', 'missing', p => {
            if (p.answer.kind !== 'fill') throw new Error('not a sheet');
            const [x, y, total] = p.answer.values;
            expect(sameAnswer(p.answer, { blanks: [x, y, total] })).toBe(true);
            expect(sameAnswer(p.answer, { blanks: [y, x, total] })).toBe(true);
            expect(sameAnswer(p.answer, { blanks: [y * 10, x, total] })).toBe(false);
            expect(sameAnswer(p.answer, { blanks: [x, x, total] })).toBe(false);
            expect(sameAnswer(p.answer, { blanks: [y, x, total + 10] })).toBe(false);
        });
    });
    test('push and pull are asked as a kind of force, so "force" does not fit the sentence', () => {
        for (const key of ['ex-push', 'ex-pull']) {
            const b = BLANKS.find(x => x.key === key)!;
            expect(b.en).toContain('This kind of force is a ___.');
            expect(b.ru).toContain('Такая сила - это ___');
        }
    });
    test('"what is it close to" has one compatible number: no 25 or 75 as near as the ten', () => {
        const seen = new Set<number>();
        each('est-2x2', 'guided', p => {
            const b = n(p, 'b'), ten = n(p, 'rb');
            seen.add(b);
            for (const c of [25, 75]) expect(Math.abs(b - c)).toBeGreaterThan(Math.abs(b - ten));
        });
        expect(seen.size).toBeGreaterThan(50);
    });
    test('an estimate that takes one number names the way, and the way gives exactly that number', () => {
        const way = (p: Problem) => {
            expect(p.prompt.en).toContain('the compatible number closest to');
            expect(p.prompt.ru).toContain('удобное число, ближайшее к');
        };
        const one = (p: Problem, x: number, key: number) => {
            const d = n(p, 'd');
            // a small dividend takes the table itself, a big one a number that ends in 0
            const small = p.prompt.en.includes('with no remainder');
            expect(p.prompt.en.includes('ends in 0')).toBe(!small);
            const cs = small ? [Math.floor(x / d) * d, Math.ceil(x / d) * d].filter((c, _, a) => Math.abs(c - x) === Math.min(...a.map(y => Math.abs(y - x)))) : closestFacts(x, d, [1, 2]);
            expect(cs).toEqual([key * d]);
        };
        for (const kind of ['estimate', 'story']) each('div-mental', kind, p => {
            if (p.answer.kind !== 'number') throw new Error('not a number');
            way(p);
            one(p, n(p, 'n'), p.answer.value);
        });
        each('div-mental', 'twostep', p => {
            way(p);
            const bike = p.data.variant === 'bike', x = bike ? n(p, 'goal') - n(p, 'done') : n(p, 'give');
            const key = p.answer.kind === 'number' ? p.answer.value : p.answer.kind === 'fill' ? p.answer.values[0] : NaN;
            one(p, x, key);
            // the miles left are step 1 of the task, the prompt does not give them away
            if (bike) expect(p.prompt.en).toContain('closest to the miles left');
        });
        each('est-quot', 'table', p => {
            way(p);
            if (p.answer.kind !== 'fill') throw new Error('not a sheet');
            const per = p.data.per as number[], { values } = p.answer;
            (p.data.beads as number[]).forEach((x, i) => expect(closestFacts(x, per[i], [0, 1, 2])).toEqual([values[i] * per[i]]));
        });
    });
});

describe('what she types into a number box', () => {
    test('a whole number is read in every way it is written on paper', () => {
        for (const s of ['865', ' 865 ', '$865', '865.00', '865.0', '865,00', '865.', '$ 865.00']) expect(readTyped(s)).toEqual({ kind: 'number', value: 865 });
        for (const s of ['1045', '1,045', '1 045', '1\u00a0045', '$1,045.00', '1 045,00']) expect(readTyped(s)).toEqual({ kind: 'number', value: 1045 });
        expect(readTyped('1,000,000')).toEqual({ kind: 'number', value: 1000000 });
        expect(readTyped('0')).toEqual({ kind: 'number', value: 0 });
    });
    test('what is not a whole number is asked again, never guessed', () => {
        for (const s of ['4.5', '4,5', '-5', '7 r 2', '865.50', '1.045', '10,45', 'abc', '$', '.']) expect(readTyped(s)).toEqual({ kind: 'unclear' });
        for (const s of ['', '   ']) expect(readTyped(s)).toEqual({ kind: 'empty' });
    });
    test('leaving a box writes the separator and changes nothing it does not understand', () => {
        expect(tidyTyped('1045', 'en')).toBe('1,045');
        expect(tidyTyped('1045', 'ru')).toBe('1\u00a0045');
        expect(tidyTyped('865.00', 'en')).toBe('865');
        expect(tidyTyped('4.5', 'en')).toBe('4.5');
        expect(tidyTyped('', 'en')).toBe('');
        for (const lang of ['en', 'ru'] as const) for (const v of [0, 7, 45, 865, 1045, 86500, 1234567]) expect(readTyped(tidyTyped(String(v), lang))).toEqual({ kind: 'number', value: v });
    });
    test('fixing a digit of a number with a separator keeps it a number', () => {
        expect(retype('1,045', '1,0456')).toBe('10456');
        expect(retype('1,000', '1,00')).toBe('100');
        expect(retype('1\u00a0045', '1\u00a004')).toBe('104');
        // her own point and comma stay, and so does a number that is still written right
        expect(retype('1,045', '1,045.0')).toBe('1,045.0');
        expect(retype('1,045', '1,045,')).toBe('1,045,');
        expect(retype('1,045', '1,046')).toBe('1,046');
        expect(retype('4', '4.')).toBe('4.');
        expect(retype('4,', '4,5')).toBe('4,5');
    });
});
