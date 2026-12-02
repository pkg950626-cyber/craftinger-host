# Game artwork

Each supported game card shows its own artwork. Files are served locally so the
site never hotlinks a third-party CDN and never shows a broken image.

## Publisher artwork (Steam games)

`counter-strike-1-6.jpg`, `counter-strike-2.jpg`, `rust.jpg`, `ark.jpg`,
`terraria.jpg`, `valheim.jpg`, `palworld.jpg`, `team-fortress-2.jpg` and
`garrys-mod.jpg` are the official Steam capsule images for those games, fetched
once by `scripts/fetch-game-art.mjs` from Steam's public artwork CDN and resized
to 616×353. Artwork remains © the respective game publishers and is used here to
identify the games the platform hosts.

## Locally drawn artwork

Minecraft Java Edition and Minecraft Bedrock Edition (plus any custom game slug
added from the owner panel) use the SVG illustrations in `client/public/games/`.
They are original to this project, so they carry no third-party licence.

## Replacing artwork

Drop a new `<slug>.jpg` (16:9, at least 616×353) into this folder to replace a
game's image — no code change needed. If a file is missing or fails to decode,
`GameCard` falls back to the game's SVG illustration instead of a broken image.
