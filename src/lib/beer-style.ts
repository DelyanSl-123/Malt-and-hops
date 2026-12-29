/** The colour of the beer in the glass, by style. Styles are free text in the admin panel, so match loosely. */
const STYLE_COLORS: [RegExp, { beer: string; ink: string }][] = [
  [/стаут|stout/i, { beer: "#4a2616", ink: "#f4e8ce" }],
  [/порт[ъe]р|porter/i, { beer: "#6e3419", ink: "#f4e8ce" }],
  [/сауър|кисел|sour|gose|гозе|плод/i, { beer: "#e0788a", ink: "#142d25" }],
  [/ipa|ипа/i, { beer: "#e8963a", ink: "#142d25" }],
  [/пшенич|вайс|weiss|wheat|wit/i, { beer: "#f2d27a", ink: "#142d25" }],
  [/пилз|pils/i, { beer: "#ecd048", ink: "#142d25" }],
  [/лагер|lager|хелес|helles/i, { beer: "#e6b53a", ink: "#142d25" }],
  [/ейл|ale/i, { beer: "#c9713a", ink: "#142d25" }],
];

export function beerStyleColor(style: string): { beer: string; ink: string } {
  return STYLE_COLORS.find(([re]) => re.test(style))?.[1] ?? { beer: "#c89b50", ink: "#142d25" };
}
