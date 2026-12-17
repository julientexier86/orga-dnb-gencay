const test = require('node:test');
const assert = require('node:assert/strict');
const { genererCodesAnonymat } = require('../js/anonymat.js');

test('codes uniques, format DNB<année>-<4 chiffres>', () => {
    const codes = genererCodesAnonymat(600, '2027');
    assert.equal(codes.length, 600);
    assert.equal(new Set(codes).size, 600);
    codes.forEach(c => assert.match(c, /^DNB2027-[1-9]\d{3}$/));
});

test('aucun blocage avec un grand effectif (ancien bug : 100 codes par classe)', () => {
    const t = Date.now();
    const codes = genererCodesAnonymat(9000, '2027');
    assert.equal(new Set(codes).size, 9000);
    assert.ok(Date.now() - t < 2000);
});

test('passage à 5 chiffres au-delà de 9 000 candidats', () => {
    const codes = genererCodesAnonymat(9500, '2027');
    assert.equal(new Set(codes).size, 9500);
    codes.forEach(c => assert.match(c, /^DNB2027-[1-9]\d{4}$/));
});

test('ordre aléatoire : deux tirages diffèrent', () => {
    assert.notDeepEqual(genererCodesAnonymat(50, '2027'), genererCodesAnonymat(50, '2027'));
});

test('cas limites', () => {
    assert.deepEqual(genererCodesAnonymat(0, '2027'), []);
    assert.match(genererCodesAnonymat(1, '')[0], /^DNBXXXX-\d{4}$/);
});
