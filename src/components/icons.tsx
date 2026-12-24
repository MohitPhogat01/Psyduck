import React from "react";
import { Platform } from "react-native";
import Svg, { Circle, G, Path, Rect } from "react-native-svg";
import type { LucideIcon as BaseIcon, LucideProps } from "lucide-react-native";
// Import only the icons we render; Metro otherwise includes the full icon barrel.
import BaseArrowLeft from "lucide-react-native/icons/arrow-left";
import BaseArrowRight from "lucide-react-native/icons/arrow-right";
import BaseArrowUpRight from "lucide-react-native/icons/arrow-up-right";
import BaseCheck from "lucide-react-native/icons/check";
import BaseChevronDown from "lucide-react-native/icons/chevron-down";
import BaseChevronLeft from "lucide-react-native/icons/chevron-left";
import BaseChevronRight from "lucide-react-native/icons/chevron-right";
import BaseCircleHelp from "lucide-react-native/icons/circle-help";
import BaseDownload from "lucide-react-native/icons/download";
import BaseHardDrive from "lucide-react-native/icons/hard-drive";
import BaseLeaf from "lucide-react-native/icons/leaf";
import BaseLink from "lucide-react-native/icons/link";
import BaseLockKeyhole from "lucide-react-native/icons/lock-keyhole";
import BaseMinus from "lucide-react-native/icons/minus";
import BaseMoon from "lucide-react-native/icons/moon";
import BasePlus from "lucide-react-native/icons/plus";
import BasePin from "lucide-react-native/icons/pin";
import BasePill from "lucide-react-native/icons/pill";
import BaseDroplets from "lucide-react-native/icons/droplets";
import BaseSettings from "lucide-react-native/icons/settings-2";
import BaseStar from "lucide-react-native/icons/star";
import BaseTrash from "lucide-react-native/icons/trash-2";
import BaseUpload from "lucide-react-native/icons/upload";
import BaseUser from "lucide-react-native/icons/user-round";

export type AppIcon = React.ComponentType<LucideProps>;
// One 24-unit grid, rounded joins and a consistent optical weight throughout the app.
function lineIcon(name: string, Base: BaseIcon): AppIcon {
  const Icon = ({ accessible = false, ...props }: LucideProps) => (
    <Base
      style={{ flexShrink: 0 }}
      size={20}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...(Platform.OS === "web"
        ? { "aria-hidden": !accessible }
        : { accessible })}
      {...props}
    />
  );
  Icon.displayName = name;
  return Icon;
}
function softIcon(
  name: string,
  draw: (color: NonNullable<LucideProps["color"]>) => React.ReactNode,
): AppIcon {
  const Icon = ({
    size = 20,
    color = "#546D52",
    strokeWidth = 1.8,
    width,
    height,
    children,
    accessible = false,
    absoluteStrokeWidth: _absolute,
    nonScalingStroke: _nonScaling,
    ...props
  }: LucideProps) => (
    <Svg
      style={{ flexShrink: 0 }}
      width={width ?? size}
      height={height ?? size}
      viewBox="0 0 24 24"
      fill="none"
      color={color}
      {...(Platform.OS === "web"
        ? { "aria-hidden": !accessible }
        : { accessible })}
      {...props}
    >
      <G
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {draw(color ?? "#546D52")}
      </G>
      {children}
    </Svg>
  );
  Icon.displayName = name;
  return Icon;
}

export const TodayIcon = softIcon("TodayIcon", (color) => (
  <>
    <Rect
      x="4"
      y="5"
      width="16"
      height="16"
      rx="3"
      fill={color}
      fillOpacity=".1"
    />
    <Path d="M4 10h16M8 3v4m8-4v4m-8 9 2.5 2.5L16 13" />
  </>
));
export const Archive = softIcon("StorageIcon", (color) => (
  <>
    <Rect
      x="4"
      y="9"
      width="16"
      height="12"
      rx="2.5"
      fill={color}
      fillOpacity=".1"
    />
    <Rect x="3" y="4" width="18" height="5" rx="1.8" />
    <Path d="M9 13h6" />
  </>
));
export const SavedIcon = softIcon("SavedIcon", (color) => (
  <>
    <Path
      d="M6 4.5A2.5 2.5 0 0 1 8.5 2h7A2.5 2.5 0 0 1 18 4.5V21l-6-3.5L6 21Z"
      fill={color}
      fillOpacity=".1"
    />
    <Path d="M10 7h4" />
  </>
));
export const PlansIcon = softIcon("PlansIcon", (color) => (
  <>
    <Rect x="3" y="5" width="18" height="16" rx="3" />
    <Path d="M3 10h18M8 3v4m8-4v4" />
    <Rect
      x="6.5"
      y="13.5"
      width="4"
      height="4"
      rx="1"
      fill={color}
      fillOpacity=".2"
      stroke="none"
    />
    <Path d="M14 14h3m-3 3h3" />
  </>
));
export const CalendarDays = PlansIcon;
export const BookOpen = softIcon("NotebookIcon", (color) => (
  <>
    <Rect
      x="5"
      y="3"
      width="15"
      height="18"
      rx="2.5"
      fill={color}
      fillOpacity=".08"
    />
    <Path d="M8 3v18M3 7h3m-3 5h3m-3 5h3m8-9h5m-5 4h5m-5 4h3" />
  </>
));
export const Heart = softIcon("WishlistIcon", (color) => (
  <Path
    d="M12 20S3 14.5 3 8.5a4.5 4.5 0 0 1 9-1 4.5 4.5 0 0 1 9 1C21 14.5 12 20 12 20Z"
    fill={color}
    fillOpacity=".12"
  />
));
export const Sprout = softIcon("GoalIcon", (color) => (
  <>
    <Path
      d="M12 21v-9M12 16C6 16 3 12 3 7c6 0 9 3 9 9Zm0-4c0-5 3-8 9-8 0 5-3 8-9 8Z"
      fill={color}
      fillOpacity=".12"
    />
    <Path d="M8 21h8" />
  </>
));
export const MapPin = softIcon("LocationIcon", (color) => (
  <>
    <Path
      d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"
      fill={color}
      fillOpacity=".08"
    />
    <Circle cx="12" cy="10" r="2.5" />
  </>
));
export const Search = softIcon("SearchIcon", (color) => (
  <>
    <Circle cx="10.5" cy="10.5" r="6.5" fill={color} fillOpacity=".07" />
    <Path d="m16 16 5 5" />
  </>
));
export const Bell = softIcon("ReminderIcon", (color) => (
  <>
    <Path d="M6 9a6 6 0 0 1 12 0v4l2 4H4l2-4Z" fill={color} fillOpacity=".1" />
    <Path d="M10 21h4M11 3V2h2v1" />
  </>
));
export const Sun = softIcon("DaylightIcon", (color) => (
  <>
    <Circle cx="12" cy="12" r="4" fill={color} fillOpacity=".15" />
    <Path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
  </>
));
export const ArrowLeft = lineIcon("ArrowLeft", BaseArrowLeft);
export const ArrowRight = lineIcon("ArrowRight", BaseArrowRight);
export const ArrowUpRight = lineIcon("ArrowUpRight", BaseArrowUpRight);
export const Check = lineIcon("Check", BaseCheck);
export const ChevronDown = lineIcon("ChevronDown", BaseChevronDown);
export const ChevronLeft = lineIcon("ChevronLeft", BaseChevronLeft);
export const ChevronRight = lineIcon("ChevronRight", BaseChevronRight);
export const CircleHelp = lineIcon("CircleHelp", BaseCircleHelp);
export const Download = lineIcon("Download", BaseDownload);
export const HardDrive = lineIcon("HardDrive", BaseHardDrive);
export const Leaf = lineIcon("Leaf", BaseLeaf);
export const Link = lineIcon("Link", BaseLink);
export const LockKeyhole = lineIcon("LockKeyhole", BaseLockKeyhole);
export const Minus = lineIcon("Minus", BaseMinus);
export const Moon = lineIcon("Moon", BaseMoon);
export const Plus = lineIcon("Plus", BasePlus);
export const Pin = lineIcon("Pin", BasePin);
export const Pill = lineIcon("Pill", BasePill);
export const Droplets = lineIcon("Droplets", BaseDroplets);
export const Settings2 = lineIcon("Settings", BaseSettings);
export const Star = lineIcon("Star", BaseStar);
export const Trash2 = lineIcon("Trash", BaseTrash);
export const Upload = lineIcon("Upload", BaseUpload);
export const UserRound = lineIcon("User", BaseUser);
export const X = softIcon("CloseIcon", () => <Path d="m6 6 12 12M6 18 18 6" />);
