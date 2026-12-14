import type {WorldFeedCategory,WorldFeedEntry} from "./game/worldFeedProjection.ts";
import type {InterfaceIcon} from "./uiIcons.ts";

export const CATEGORY_ICONS:Record<WorldFeedCategory,InterfaceIcon>={
  death:"skull",boss:"shield",combat:"swords",levelup:"spark",party:"users",
  treasure:"treasure",trap:"warning",depth:"map",travel:"shop",
};
export function echoIcon(entry:WorldFeedEntry):InterfaceIcon{
  if(entry.category==="depth")return entry.title.endsWith("DESCENDED")?"arrow-down":"arrow-up";
  return CATEGORY_ICONS[entry.category];
}
