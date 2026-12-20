import { HomeworkUnit } from "./types";
import { DEMO_UNIT } from "./seed";

/**
 * Yeni ödevler buraya eklendikçe ve GitHub'a push edildikçe,
 * uygulama henüz Redis'e aktarılmamış olan yeni üniteleri otomatik olarak içeri alır.
 * Öğretmen panelinden yapılan düzenlemeler veya silinen eski üniteler bozulmaz.
 */
export const CATALOG_UNITS: HomeworkUnit[] = [DEMO_UNIT];
