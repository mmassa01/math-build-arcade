const fs = require("node:fs");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const js = fs.readFileSync("dist/arcade.js", "utf8");
const css = fs.readFileSync("dist/arcade.css", "utf8");
const html = fs.readFileSync("dist/index.html", "utf8");
const expected = {
  horse: "gallery/horse.jpg",
  jetski: "gallery/breaker-bay.jpg",
  subway: "gallery/subway.jpg",
  sprint: "gallery/sprint.jpg",
  castle: "castle/island-castle-hd-final.jpg",
  seed: "seed-thumb.jpg",
  hangar: "hangar-thumb.jpg",
  pong: "gallery/pong.jpg",
  invaders: "gallery/invaders.jpg",
  dragon: "gallery/dragon.jpg",
  rift: "rift/cover.jpg",
};
const tileHost = {
  style: {},
  querySelectorAll() {
    return [];
  },
};
const config = js.match(/const worlds=\{.*?\};/)[0];
const render = js.slice(
  js.indexOf("function renderTiles()"),
  js.indexOf("function openWorld("),
);
vm.runInNewContext(config + "\n" + render + "\nrenderTiles()", {
  $: (id) => (id === "tiles" ? tileHost : null),
});
const tiles = Array.from(
  tileHost.innerHTML.matchAll(
    /<article[^>]+data-tile="([^"]+)"[^>]*>(.*?)<\/article>/gs,
  ),
);
assert.equal(tiles.length, Object.keys(expected).length);
const images = new Set();
for (const [, key, content] of tiles) {
  const image = content.match(/<img src="([^"]+)"/)[1];
  assert.equal(image, expected[key], key + " must use its own artwork");
  assert(content.includes('data-open="' + key + '" data-action="play"'));
  assert(content.includes('data-open="' + key + '" data-action="demo"'));
  assert(fs.statSync("dist/" + image).size > 1000);
  images.add(image);
}
assert.equal(images.size, tiles.length);
assert(!css.includes("game-art-hd.png"));
assert(html.includes("All " + tiles.length + " adventures"));
console.log(
  "PASS every Arcade tile has distinct artwork, play and demo actions",
);
