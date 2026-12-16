import type { Pokemon, PokemonGender } from "../types/pokemon";
import type { PokemonType } from "../types/pokemon-type";
import { megaFormFullName, findMegaFormByStone } from "./pokemonForm";
import manifest from "../data/spriteManifest.json";
import manifest30 from "../data/spriteManifest30.json";

/**
 * 포켓몬 아바타 스프라이트 해석. `public/sprites/` 를 스캔해 만든 `spriteManifest.json`
 * ({ 공백제거한_파일명: "/sprites/..." })에서 찾는다. 매니페스트는 `npm run sprites` 로 재생성.
 *
 * 파일명 규칙(사용자 제공): `{종족명}.webp` 기본, 폼은 괄호 접미사 —
 *  - 성별: `{종족명}(수컷|암컷)`  (genderedSprite 종)
 *  - 겉모습: `{종족명}({cosmeticForm.label})`  (마휘핑·비비용 등)
 *  - 폼 변종: `{종족명}({formVariant.label})`  (루가루암)
 *  - 크기 변종: `{종족명}({sizeForm.label})`  (펌킨인)
 *  - 리전폼: `{기본명}(알로라|가라르|히스이|팔데아 …)`
 *  - 메가: `메가진화/메가{종족명}[XY]`  (= pokemonForm.megaFormFullName)
 * 매칭이 없으면 null — 호출부(PokemonAvatar)가 이니셜+그라디언트로 폴백한다.
 */

const MANIFEST = manifest as Record<string, string>;
/** 30주년 기념 세트(`public/sprites/30주년/`) — 파일 이름은 기본 세트와 같고, 폼 파일이 없는 종은 한 장뿐이다 */
const MANIFEST_30 = manifest30 as Record<string, string>;

/** 매칭 키 정규화 — 매니페스트와 동일하게 공백만 제거(라벨 "한낮의모습" ↔ 파일 "한낮의 모습"). */
const norm = (s: string): string => s.replace(/\s+/g, "");

/** 매니페스트에서 정규화 키로 찾는다. */
function look(key: string | undefined | null, from: Record<string, string> = MANIFEST): string | null {
  if (!key) return null;
  return from[norm(key)] ?? null;
}

/** 8.4 C1: 토글 그림 — 두 세트에 다 있는 그림 중 아무거나 한 장의 기본·30주년 짝 */
export function randomLogoPair(): { base: string; anniversary: string } {
  const keys = Object.keys(MANIFEST_30).filter((k) => MANIFEST[k]);
  const key = keys[Math.floor(Math.random() * keys.length)];
  return { base: MANIFEST[key], anniversary: MANIFEST_30[key] };
}

/** 범용 메가진화 심볼 아이콘(`public/sprites/메가진화/메가진화.webp`) — 특정 종과 무관한 메가 마크.
 * 배틀타워 메가진화 선언 토글 등에서 쓴다. 에셋이 없으면 null. */
export const MEGA_SYMBOL_SPRITE_URL: string | null = look("메가진화");

/**
 * 지닌 도구/메가스톤 아이콘 URL(§1-2). `itemId`는 곧 도구명이라(`items.json`에서 id === name)
 * `public/sprites/도구/{도구명}.webp`(메가스톤은 `도구/메가스톤/{스톤명}.png`) 매니페스트 키가 된다.
 * 스프라이트가 없으면 null — 호출부(ItemIcon)가 아무것도 렌더하지 않는다(폴백 아이콘 없음).
 */
export function resolveItemSpriteUrl(itemId: string | null | undefined): string | null {
  return look(itemId);
}

/**
 * `pokemon.id` 가 파일명 stem 과 다른 종(리전폼 접두사, 파일명 오타 등)의 보정.
 * 값은 파일명 stem(공백 유무 무관 — look 이 정규화한다).
 */
const ID_TO_SPRITE_STEM: Record<string, string> = {
  // 팔데아 리전폼: id 는 "팔데아" 접두사, 파일명은 "켄타로스(팔데아 …종)".
  팔데아켄타로스컴뱃종: "켄타로스(팔데아 컴뱃종)",
  팔데아켄타로스블레이즈종: "켄타로스(팔데아 블레이즈종)",
  팔데아켄타로스워터종: "켄타로스(팔데아 워터종)",
  플라엣테영원의꽃: "플라엣테(영원의 꽃)",
  // 배틀스위치: 기본 파일이 폼별(실드폼·블레이드폼) 두 장으로 나뉘었다. 지금은 항상 실드폼을 보인다
  // (폼 변경 표시는 8.3에서 엔진 로그 줄과 함께 — 그때 블레이드폼 파일을 연결한다).
  킬가르도: "킬가르도(실드폼)",
  // 돌핀맨: 기본 파일이 폼별(나이브폼·마이티폼) 두 장으로 나뉘었다. 기본 표시는 나이브폼, 히어로폼은 heroForm 옵션(8.3 fix-71).
  돌핀맨: "돌핀맨(나이브폼)",
  // 모르페코: 30주년 세트는 모양별 두 장이라 이름만 있는 파일이 없다. 기본 세트에는 이 파일이 없어 `모르페코`로 떨어진다.
  모르페코: "모르페코(배부른 모양)",
};

/** 리전폼: id 가 `알로라|가라르|히스이` 로 시작하면 `{나머지}({접두사})` 파일명으로 바꿔 본다. */
function regionalStem(id: string): string | null {
  const m = id.match(/^(알로라|가라르|히스이)(.+)$/);
  return m ? `${m[2]}(${m[1]})` : null;
}

/** pokemon.formVariants 에서 id 로 폼을 찾는다(기준 폼이어도 반환 — resolveFormVariant 와 다름). */
function pickFormVariant(pokemon: Pokemon, formVariantId?: string) {
  const forms = pokemon.formVariants;
  if (!forms || forms.length === 0) return undefined;
  return (
    forms.find((f) => f.id === formVariantId) ??
    forms.find((f) => f.standard) ??
    forms[0]
  );
}

function pickSizeForm(pokemon: Pokemon, sizeFormId?: string) {
  const forms = pokemon.sizeForms;
  if (!forms || forms.length === 0) return undefined;
  return forms.find((f) => f.id === sizeFormId) ?? forms.find((f) => f.standard) ?? forms[0];
}

function pickCosmeticForm(pokemon: Pokemon, cosmeticFormId?: string) {
  const forms = pokemon.cosmeticForms;
  if (!forms || forms.length === 0) return undefined;
  return forms.find((f) => f.id === cosmeticFormId) ?? forms.find((f) => f.standard) ?? forms[0];
}

const FORECAST_FORM_LABEL: Partial<Record<PokemonType, string>> = { 불꽃: "태양의 모습", 물: "빗방울의 모습", 얼음: "설운의 모습" };

export interface SpriteFormOptions {
  /** getEffectiveGender 결과. genderedSprite 종에서 수컷/암컷 스프라이트를 가른다. 미지정이면 수컷. */
  gender?: PokemonGender | null;
  /** 슬롯의 cosmeticForm(마휘핑·비비용 등). 미지정이면 기준 모습. */
  cosmeticForm?: string;
  /** 슬롯의 formVariant(루가루암). 미지정이면 기준 폼. */
  formVariant?: string;
  /** 슬롯의 sizeForm(펌킨인). 미지정이면 기준 크기. */
  sizeForm?: string;
  /** 활성 메가폼 id(예: "리자몽-메가X"). */
  activeMegaForm?: string;
  /** 킬가르도(배틀스위치)의 현재 폼. 킬가르도 외 종에는 영향이 없다. */
  stanceForm?: "shield" | "blade";
  /** 마이티체인지(돌핀맨) 히어로폼이면 마이티폼 파일. `Pokemon.heroForm`이 있는 종에만 쓴다 */
  heroForm?: boolean;
  /** 기분파(캐스퐁) 날씨 폼 타입. 불꽃·물·얼음이면 그 모습 파일, 그 외·파일 없음이면 다음 단계 */
  forecastType?: PokemonType;
  /** 장착 도구 — 메가스톤이면 그 메가폼 스프라이트를 쓴다. activeMegaForm 이 우선. */
  item?: string | null;
  /** 30주년 기념 세트를 먼저 찾는다. 거기 없으면 기본 세트 */
  anniversary?: boolean;
}

/**
 * 이 포켓몬(+폼 옵션)에 맞는 스프라이트 URL. 없으면 null.
 * 폼 우선순위: 메가 → 겉모습 → 폼 변종 → 크기 변종 → 성별 → 리전/오타 보정 → 기본명.
 * 폼 파일만 있고 기본 파일이 없는 종(펌킨인·루가루암·마휘핑 등)은 기준 폼 파일로 자연히 떨어진다.
 */
export function resolvePokemonSpriteUrl(pokemon: Pokemon, opts: SpriteFormOptions = {}): string | null {
  return (opts.anniversary ? resolveIn(MANIFEST_30, pokemon, opts) : null) ?? resolveIn(MANIFEST, pokemon, opts);
}

/** 한 세트 안에서 폼 우선순위대로 찾는다 */
function resolveIn(from: Record<string, string>, pokemon: Pokemon, opts: SpriteFormOptions): string | null {
  const find = (key: string | undefined | null) => look(key, from);
  // 1) 메가
  const mega =
    pokemon.megaEvolutions?.find((m) => m.form === opts.activeMegaForm) ??
    findMegaFormByStone(pokemon, opts.item ?? null);
  if (mega) {
    const cf = pickCosmeticForm(pokemon, opts.cosmeticForm);
    const hit = (cf && find(`${megaFormFullName(mega)}(${cf.label})`)) ?? find(megaFormFullName(mega));
    if (hit) return hit;
  }

  // 1-2) 배틀스위치 폼(킬가르도) — 폼 파일이 없는 종이면 look이 null이라 다음 단계로 떨어진다
  if (opts.stanceForm && pokemon.stanceChangeForms) {
    const hit = find(`${pokemon.id}(${opts.stanceForm === "blade" ? "블레이드폼" : "실드폼"})`);
    if (hit) return hit;
  }

  // 1-3) 히어로폼(돌핀맨) — 폼 파일이 없는 종이면 look이 null이라 다음 단계로 떨어진다
  if (opts.heroForm && pokemon.heroForm) {
    const hit = find(`${pokemon.id}(마이티폼)`);
    if (hit) return hit;
  }

  // 1-4) 기분파 날씨 폼(캐스퐁) — 폼 파일이 없는 종이면 look이 null이라 다음 단계로 떨어진다
  const forecastLabel = opts.forecastType && FORECAST_FORM_LABEL[opts.forecastType];
  if (forecastLabel) {
    const hit = find(`${pokemon.id}(${forecastLabel})`);
    if (hit) return hit;
  }

  // 2) 겉모습(마휘핑 계열)
  if (pokemon.cosmeticForms) {
    const cf = pickCosmeticForm(pokemon, opts.cosmeticForm);
    const hit = find(cf && `${pokemon.id}(${cf.label})`);
    if (hit) return hit;
  }

  // 3) 폼 변종(루가루암 계열)
  if (pokemon.formVariants) {
    const fv = pickFormVariant(pokemon, opts.formVariant);
    const hit = find(fv && `${pokemon.id}(${fv.label})`);
    if (hit) return hit;
  }

  // 4) 크기 변종(펌킨인 계열)
  if (pokemon.sizeForms) {
    const sf = pickSizeForm(pokemon, opts.sizeForm);
    const hit = find(sf && `${pokemon.id}(${sf.label})`);
    if (hit) return hit;
  }

  // 5) 성별(화염레오·대쓰여너·냐오닉스)
  if (pokemon.genderedSprite) {
    const g = opts.gender === "female" ? "암컷" : "수컷";
    const hit = find(`${pokemon.id}(${g})`);
    if (hit) return hit;
  }

  // 6) 리전폼/파일명 보정
  const overridden = find(ID_TO_SPRITE_STEM[pokemon.id]) ?? find(regionalStem(pokemon.id));
  if (overridden) return overridden;

  // 7) 기본명
  return find(pokemon.id);
}
