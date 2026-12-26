import { HomeworkUnit } from "./types";
import { DEMO_UNIT } from "./seed";
import {
  BIO_LIVING_THINGS_UNIT,
  MATH_PERIMETER_UNIT,
} from "./units-2026-12";

/**
 * Yeni ödevler buraya eklendikçe ve GitHub'a push edildikçe,
 * uygulama henüz Redis'e aktarılmamış olan yeni üniteleri otomatik olarak içeri alır.
 * Öğretmen panelinden yapılan düzenlemeler veya silinen eski üniteler bozulmaz.
 */
export const CATALOG_UNITS: HomeworkUnit[] = [
  MATH_PERIMETER_UNIT,
  BIO_LIVING_THINGS_UNIT,
  DEMO_UNIT,
];
