// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { ProductImages } from './ProductImages.js'
import { StoreImageUpload } from './StoreImageUpload.js'
import { R, F, Storage } from '../../render/runtime.js'

export class ImageVariants {
  static fqcn = 'App\\Support\\ImageVariants'
  static get DISPLAY(): any {
    return R.once(this, 'DISPLAY', () => 0)
  }
  static get THUMB(): any {
    return R.once(this, 'THUMB', () => 640)
  }
  static get MID(): any {
    return R.once(this, 'MID', () => 1280)
  }
  static get DISK(): any {
    return R.once(this, 'DISK', () => 'public')
  }
  static get SIDES(): any {
    return R.once(this, 'SIDES', () =>
      R.m(['products', ProductImages.MAX_SIDE], ['website', StoreImageUpload.MAX_SIDE])
    )
  }

  static base($path: any): any {
    $path = R.s($path)
    return R.s(F.preg_replace('/(\\.w\\d+\\.webp)+$/', '', $path))
  }

  static chosen($raw: any, $side: any): any {
    let $display: any, _t1: any, $wanted: any, $candidate: any
    $raw = R.s($raw)
    $side = R.int($side)
    if (
      ($display = ImageVariants.display($raw)) == null ||
      F.str_ends_with($raw, '.w' + R.s(ImageVariants.THUMB) + '.webp')
    ) {
      return $raw
    }
    $wanted =
      ((_t1 = $side),
      R.same(_t1, ImageVariants.THUMB)
        ? R.l(
            ImageVariants.path($raw, ImageVariants.THUMB),
            ImageVariants.path($raw, ImageVariants.MID),
            $display
          )
        : R.same(_t1, ImageVariants.MID)
          ? R.l(ImageVariants.path($raw, ImageVariants.MID), $display)
          : R.l($display))
    L1: for (const [, v1] of R.each($wanted)) {
      $candidate = v1
      if (
        R.same($candidate, $raw) ||
        R.t(F.is_file(R.call(Storage.disk(ImageVariants.DISK), 'path', [$candidate])))
      ) {
        return $candidate
      }
    }
    return $raw
  }

  static display($path: any): any {
    let $side: any
    $path = R.s($path)
    $side = ImageVariants.side($path)
    return $side == null ? null : ImageVariants.path($path, $side)
  }

  static path($path: any, $side: any): any {
    $path = R.s($path)
    $side = R.int($side)
    return R.s(ImageVariants.base($path)) + '.w' + R.s($side) + '.webp'
  }

  static side($path: any): any {
    $path = R.s($path)
    return R.at(ImageVariants.SIDES, F.strtok($path, '/')) ?? null
  }

  static url($raw: any, $side: any): any {
    if ($raw != null) $raw = R.s($raw)
    $side = R.int($side)
    if (F.blank($raw)) {
      return ''
    }
    if (F.str_starts_with($raw, 'http')) {
      return $raw
    }
    return Storage.url(ImageVariants.chosen($raw, $side))
  }
}
R.register(ImageVariants)
