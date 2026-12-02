const assert = require("node:assert/strict");
const test = require("node:test");
const {cost} = require("../../template/components/data.js");
const rate = {hit:"0.20", miss:"2.00", output:"6.00"};
const inputs = {input:"10", output:"3", hit:"50"};

test("cache-weighted cost and both extreme hit rates", () => {
    assert.equal(cost(inputs, rate).cents, 2900n);
    assert.equal(cost({...inputs, hit:"0"}, rate).cents, 3800n);
    assert.equal(cost({...inputs, hit:"100"}, rate).cents, 2000n);
});
test("round exactly to cents after summing costs", () => {
    assert.equal(cost({input:"0.005", output:"0", hit:"100"}, {hit:"1"}).cents, 1n);
    assert.equal(cost({input:"0.004999", output:"0", hit:"100"}, {hit:"1"}).cents, 0n);
});
test("missing rates are never substituted for billable quantities", () => {
    assert.equal(cost(inputs, {}).status, "no-rate");
    assert.equal(cost({...inputs, input:"0", output:"0"}, {}).cents, 0n);
    assert.equal(cost({...inputs, input:"0"}, {output:"3"}).cents, 900n);
});
test("reject blank, negative, exponent, too many decimal places and out-of-range inputs", () => {
    for (const value of ["", null, " -1", "1e3", "1.0000009", "1000001", NaN]) {
        assert.equal(cost({...inputs, input:value}, rate).status, "invalid");
    }
    for (const value of ["100.000001", "-1", "abc"]) {
        assert.equal(cost({...inputs, hit:value}, rate).status, "invalid");
    }
});
test("large numbers retain exact cents", () => {
    const result = cost({input:"1000000", output:"1000000", hit:"50"},
        {hit:"1000000", miss:"1000000", output:"1000000"});
    assert.equal(result.cents, 200000000000000n);
});
