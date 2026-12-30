// Numbers for design work. In phase 2 the ideas that the designers have are also the design of the
// games that the factory ships, the way code is the lines of those games.

// The design work that each line of code needs. A studio that makes this much has a coverage of 1,
// and its games come out the way the engine alone would make them.
export const DESIGN_PER_LINE = 0.002;
// The returns go down. What counts is coverage to this power, over itself plus one. That is 0 with
// no design, a half at a coverage of 1, and close to 1 with far more design than the code needs.
export const DESIGN_SHARPNESS = 1.5;
// What each line of new games is worth next to a normal one, from no design at all up to all the
// design a game can use.
export const DESIGN_PULL_MIN = 0.4;
export const DESIGN_PULL_MAX = 1.6;
// The stars of the portfolio move by up to this much, down with no design and up with a lot of it.
export const DESIGN_STARS = 0.4;
// Once the Generator designs, it covers the code this many times over, however much code there is.
// The designers still add to that, but there is little left to add. The description of the
// research says this number in words.
export const GENERATOR_DESIGN_COVERAGE = 2;

// The meter on the page. These are only for show, and no rule reads them. Between the first two it
// hardly matters whom the player hires next, so the page says nothing about it.
export const DESIGN_TOO_LITTLE = 0.6;
export const DESIGN_TOO_MUCH = 1.8;
// The right end of the meter. More than this is as good as this.
export const DESIGN_METER_TOP = 2.5;
