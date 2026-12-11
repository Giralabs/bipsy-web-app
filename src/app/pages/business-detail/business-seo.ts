import { PageSeo } from '../../core/page-meta.service';
import { fixImageUrl } from '../../shared/image-url';
import { BusinessSeoInput, ImageResolver, absoluteOnly, businessSeoData } from './business-seo-core';

/**
 * The business page's SEO for `PageMetaService`. The rules live in
 * `business-seo-core.ts`, shared with `api/negocio.ts`; here images are
 * resolved against the API the app is talking to.
 */
export {
  businessBreadcrumbJsonLd,
  businessCanonicalPath,
  businessDescription,
  businessJsonLd,
  businessTitle,
} from './business-seo-core';
export type { BusinessSeoInput } from './business-seo-core';

/** The API's relative paths made absolute, and then only if they are. */
const appImage: ImageResolver = raw => absoluteOnly(fixImageUrl(raw));

/** Everything the page hands to `PageMetaService.apply`. */
export function businessSeo(input: BusinessSeoInput): PageSeo {
  return businessSeoData(input, appImage);
}
