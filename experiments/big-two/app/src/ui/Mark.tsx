import Svg, { Path } from "react-native-svg";

// 大 ("big"), the Big Two mark. Drawn from Noto Serif TC Black as a shape, so the app needs no Chinese font.
const D = "M824 654Q824 654 839.0 643.0Q854 632 877.5 614.0Q901 596 926.5 575.5Q952 555 973 536Q971 529 963.0 525.0Q955 521 945 521H40L33 549H741ZM595 832Q593 820 584.5 813.0Q576 806 558 803Q556 708 552.5 618.0Q549 528 535.0 444.0Q521 360 490.0 283.5Q459 207 402.0 138.5Q345 70 254.5 11.5Q164 -47 32 -96L24 -83Q142 -7 214.5 75.5Q287 158 325.0 247.0Q363 336 377.5 432.5Q392 529 394.0 633.5Q396 738 396 850ZM549 542Q560 470 589.5 401.0Q619 332 670.0 269.5Q721 207 797.5 154.5Q874 102 979 63L978 51Q923 40 890.5 3.5Q858 -33 849 -96Q763 -40 705.5 36.0Q648 112 613.0 199.0Q578 286 560.5 374.0Q543 462 535 540Z";
const VIEW = "24 -850 955 946";

export function Da({ size, color }: { size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox={VIEW}>
      <Path d={D} fill={color} transform="scale(1,-1)" />
    </Svg>
  );
}
