import type { Metadata } from 'next';
import { languageAlternates, localizedHref } from '@/lib/seo';

export type SeoPage = 'home' | 'upscaler' | 'bg_remove';

export interface PageSeo {
  title: string;
  description: string;
  keywords: string[];
}

/** Canonical path for each page, shared by every language. */
export const PAGE_PATHS: Record<SeoPage, string> = {
  home: '/',
  upscaler: '/upscaler/',
  bg_remove: '/bg_remove/',
};

/**
 * Open Graph locale codes for the languages Pixelify ships.
 * These follow the language → primary market mapping used for keyword research.
 */
const OG_LOCALES: Record<string, string> = {
  en: 'en_US',
  es: 'es_ES',
  fr: 'fr_FR',
  pt: 'pt_BR',
  zh: 'zh_CN',
  ja: 'ja_JP',
  ko: 'ko_KR',
  hi: 'hi_IN',
  ru: 'ru_RU',
};

/**
 * Page- and language-specific SEO copy.
 *
 * Keywords are researched per market rather than translated: each list uses the
 * phrasing people actually type in that language (e.g. "quitar fondo" in
 * Spanish, "背景 透過" in Japanese, "누끼" in Korean, "抠图" in Chinese,
 * Devanagari + Hinglish for Hindi). One page owns one intent so the three
 * pages do not compete for the same query.
 */
export const PAGE_SEO: Record<SeoPage, Record<string, PageSeo>> = {
  home: {
    en: {
      title: 'Free AI Photo Editor, Upscaler & BG Remover | Pixelify.me',
      description:
        'Edit photos in your browser with AI: upscale images up to 8×, remove backgrounds instantly, and keep every file on-device. Free, private, no sign-up.',
      keywords: [
        'ai photo editor',
        'ai photo editor free',
        'ai photo editor online free',
        'ai photo editor no sign up',
        'ai photo editor free no sign up',
        'online photo editor',
        'online photo editor ai',
        'online photo editor free',
        'edit photos online free',
        'edit photos online free ai',
        'edit photos online free no sign up',
        'photo editor ai free',
        'browser photo editor',
        'on-device photo editor',
        'private photo editor',
      ],
    },
    es: {
      title: 'Editor de fotos IA gratis: escalar y quitar fondo | Pixelify.me',
      description:
        'Edita tus fotos en el navegador con IA: escala imágenes hasta 8×, quita el fondo al instante y mantén los archivos en tu dispositivo. Gratis y privado.',
      keywords: [
        'editor de fotos ia',
        'editor de fotos ia gratis',
        'editor de fotos ia online gratis',
        'editor de fotos ia gratis sin registro',
        'editor de fotos online',
        'editor de fotos online gratis',
        'editor de fotos online gratis con ia',
        'editor de fotos online gratis sin marca de agua',
        'editar fotos online gratis',
        'editar fotos online gratis con ia',
        'editar fotos online ia',
        'editor de imagenes ia',
        'editor de imagenes online gratis',
        'editor de imágenes ia gratis',
        'editor de fotos online gratis para pc',
      ],
    },
    fr: {
      title: 'Éditeur photo IA gratuit : agrandir et détourer | Pixelify.me',
      description:
        'Retouchez vos photos dans le navigateur grâce à l’IA : agrandissez jusqu’à 8×, supprimez le fond instantanément et gardez vos fichiers sur votre appareil. Gratuit.',
      keywords: [
        'éditeur photo ia',
        'éditeur photo ia gratuit',
        'éditeur photo ia en ligne',
        'éditeur photo ia gratuit en ligne',
        'éditeur photos en ligne',
        'éditeur photos en ligne gratuit',
        'éditeur d’image en ligne',
        'éditeur d’image en ligne gratuit',
        'retouche photo en ligne',
        'retouche photo en ligne gratuite avec ia',
        'retouche photo en ligne sans inscription',
        'modifier photo avec ia',
        'modifier photo avec ia gratuit',
        'logiciel photo ia',
        'édition image en ligne',
      ],
    },
    pt: {
      title: 'Editor de fotos com IA grátis, upscaler e removedor | Pixelify.me',
      description:
        'Edite fotos no navegador com IA: aumente a resolução até 8×, remova o fundo na hora e mantenha seus arquivos no dispositivo. Grátis, privado e sem cadastro.',
      keywords: [
        'editor de fotos ia',
        'editor de fotos ia grátis',
        'editor de fotos ia online',
        'editor de fotos ia online grátis',
        'editor de fotos ia sem restrição',
        'editor de fotos online',
        'editor de fotos online grátis',
        'editar foto online',
        'editar foto online grátis',
        'editar fotos com ia',
        'editar fotos com ia grátis',
        'editar fotos online grátis',
        'editor de imagem ia',
        'editor de imagem online grátis',
        'editor de imagem online grátis ia',
      ],
    },
    zh: {
      title: 'AI 修图工具：在线抠图与图片高清放大 | Pixelify.me',
      description:
        '在浏览器中用 AI 编辑图片：最高 8 倍放大、一键抠图去背景，所有处理都在本地完成，不上传、不联网、免费使用。',
      keywords: [
        'ai修图',
        'ai修图在线',
        'ai修图免费',
        'ai修图工具',
        'ai修图网站',
        'ai修图软件',
        '在线修图',
        '在线修图免费',
        '图片编辑',
        '图片编辑器',
        '图片编辑在线',
        '图片编辑在线免费',
        '图片编辑ai',
        '在线修图工具',
        '照片编辑免费',
      ],
    },
    ja: {
      title: 'AI写真編集・画像高画質化・背景透過ツール | Pixelify.me',
      description:
        'ブラウザだけでAI写真編集。画像を最大8倍に高画質化、ワンクリックで背景透過。ファイルは端末内で処理され、アップロード不要・無料で使えます。',
      keywords: [
        '写真 編集 ai',
        '写真 編集 ai 無料',
        '写真 編集 ai サイト',
        '写真 編集 ai ローカル',
        '写真 加工',
        '写真 加工 無料',
        '写真 加工 サイト',
        '写真 加工 ai',
        '画像 編集',
        '画像 編集 無料',
        '画像 編集 サイト',
        '画像 編集 ブラウザ',
        '画像 加工',
        '画像 加工 ai',
        '画像 加工 無料',
      ],
    },
    ko: {
      title: 'AI 사진 편집·이미지 화질 개선·배경 제거 | Pixelify.me',
      description:
        '브라우저에서 AI로 사진을 편집하세요. 최대 8배 화질 개선, 클릭 한 번으로 배경 제거. 모든 처리는 기기 안에서 이뤄지며 업로드 없이 무료로 사용할 수 있습니다.',
      keywords: [
        'ai 사진 편집',
        'ai 사진 편집 사이트',
        'ai 사진 편집 무료',
        'ai 사진 편집 프로그램',
        '사진 편집',
        '사진 편집 사이트',
        '사진 편집 사이트 무료',
        '사진 편집 ai',
        '사진 편집 ai 무료',
        '사진 편집 pc 무료',
        '이미지 편집',
        '이미지 편집 사이트',
        '온라인 사진 편집 사이트',
        '사진 편집 프로그램',
        '이미지 편집 프로그램',
      ],
    },
    hi: {
      title: 'AI फोटो एडिटर, इमेज अपस्केलर और बैकग्राउंड रिमूवर | Pixelify.me',
      description:
        'ब्राउज़र में AI से फोटो एडिट करें: इमेज को 8× तक अपस्केल करें और एक क्लिक में बैकग्राउंड हटाएं। फाइलें आपके डिवाइस पर रहती हैं, अपलोड नहीं होतीं। मुफ्त और निजी।',
      keywords: [
        'फोटो एडिटर',
        'फोटो एडिटर ऑनलाइन',
        'फोटो एडिटर ऑनलाइन फ्री',
        'फोटो एडिट',
        'फोटो एडिटिंग',
        'फोटो एडिट करने वाला',
        'फोटो एडिटिंग करने वाला',
        'इमेज एडिटर',
        'इमेज एडिटर ऑनलाइन',
        'photo editor',
        'photo editor online',
        'photo editor online free',
        'photo editor ai',
        'image editor online',
        'image editor online free',
      ],
    },
    ru: {
      title: 'ИИ-фоторедактор: улучшение фото и удаление фона | Pixelify.me',
      description:
        'Редактируйте фото в браузере с помощью ИИ: увеличивайте до 8×, удаляйте фон в один клик. Файлы остаются на устройстве — без загрузки, бесплатно и приватно.',
      keywords: [
        'фоторедактор',
        'фоторедактор онлайн',
        'фоторедактор онлайн бесплатно',
        'фоторедактор без регистрации',
        'редактор фото онлайн',
        'редактор фото онлайн бесплатно',
        'нейросеть для фото',
        'нейросеть для фото бесплатно',
        'нейросеть для фото онлайн',
        'редактировать фото',
        'редактировать фото онлайн',
        'редактировать фото с помощью ии',
        'редактировать фото нейросеть',
        'фоторедактор ии',
        'фоторедактор ии бесплатно',
      ],
    },
  },

  upscaler: {
    en: {
      title: 'AI Image Upscaler: Upscale Photos 4×/8× Free | Pixelify.me',
      description:
        'Upscale images up to 8× in your browser with AI super-resolution. Sharpen low-res photos, restore detail, and export 4K/8K results — free, private, no uploads.',
      keywords: [
        'ai image upscaler',
        'image upscaler',
        'image upscaler free',
        'image upscaler 4k',
        'image upscaler free online',
        'upscale image online',
        'upscale image free',
        'upscale image to 4k',
        'increase image resolution',
        'increase image resolution online free',
        'increase image resolution and quality',
        'photo enhancer',
        'photo enhancer ai',
        '8x upscaler',
        'restore old photos',
      ],
    },
    es: {
      title: 'Escalar imágenes con IA: mejora la calidad hasta 8× | Pixelify.me',
      description:
        'Aumenta la resolución de tus fotos hasta 8× con IA. Mejora la calidad, recupera detalles y exporta en 4K sin subir tus imágenes a la nube. Gratis y privado.',
      keywords: [
        'escalar imagen',
        'escalar imagen con ia',
        'escalar imagen online',
        'escalar imagen a 4k',
        'escalar imagen sin perder calidad',
        'aumentar resolución de imagen',
        'aumentar resolución de imagen con ia',
        'aumentar resolución de imagen online gratis',
        'aumentar resolución de imagen a 4k',
        'agrandar imagen',
        'agrandar imagen con ia',
        'agrandar imagen sin perder calidad',
        'mejorar calidad de imagen',
        'mejorar calidad de imagen con ia',
        'mejorar calidad de imagen online gratis',
      ],
    },
    fr: {
      title: 'Agrandir une image avec l’IA : qualité jusqu’à 8× | Pixelify.me',
      description:
        'Augmentez la résolution de vos images jusqu’à 8× grâce à l’IA. Améliorez la netteté, restaurez les détails et exportez en 4K, sans envoi sur le cloud.',
      keywords: [
        'agrandir image',
        'agrandir image ia',
        'agrandir image gratuit',
        'agrandir image en ligne',
        'agrandir image sans perte de qualité',
        'augmenter résolution image',
        'augmenter résolution image en ligne',
        'augmenter résolution image ia',
        'améliorer qualité image',
        'améliorer qualité image ia',
        'améliorer qualité image en ligne gratuit',
        'upscaler image',
        'upscaler image ia',
        'agrandir image ia gratuit',
        'upscaler image 4k',
      ],
    },
    pt: {
      title: 'Aumentar resolução de imagem com IA até 8× | Pixelify.me',
      description:
        'Aumente a resolução das suas fotos até 8× com IA. Melhore a qualidade, recupere detalhes e exporte em 4K sem enviar imagens para a nuvem. Grátis e privado.',
      keywords: [
        'aumentar resolução de imagem',
        'aumentar resolução de imagem com ia',
        'aumentar resolução de imagem online grátis',
        'aumentar resolução de imagem sem perder qualidade',
        'aumentar resolução de imagem grátis',
        'melhorar qualidade de imagem',
        'melhorar qualidade de imagem com ia',
        'melhorar qualidade de imagem 4k',
        'melhorar qualidade de imagem online grátis',
        'ampliar imagem',
        'ampliar imagem com ia',
        'ampliar imagem online gratuito',
        'upscale imagem',
        'upscale imagem com ia',
        'upscale imagem grátis',
      ],
    },
    zh: {
      title: '图片高清修复与放大：AI 无损放大至 8 倍 | Pixelify.me',
      description:
        '用 AI 将图片放大至 8 倍并修复画质，提升清晰度、还原细节，支持 4K 导出，全程在浏览器本地处理，图片不上传，免费使用。',
      keywords: [
        '图片放大',
        '图片放大ai',
        'ai图片高清修复',
        '图片放大不模糊',
        '图片放大变清晰',
        '图片放大工具',
        '图片高清修复',
        '图片高清修复ai',
        '图片高清修复在线',
        '图片高清修复免费',
        '提高图片分辨率',
        '老照片修复',
        '老照片修复ai',
        '老照片修复在线',
        '老照片修复免费',
      ],
    },
    ja: {
      title: '画像 高画質化・AI 拡大で最大8倍に | Pixelify.me',
      description:
        'AIで画像を最大8倍に拡大し、ぼやけやノイズを補正。解像度を上げて4K出力にも対応。ブラウザ内で処理するため画像はアップロードされません。',
      keywords: [
        '画像 高画質化',
        '画像 高画質化 ai',
        '画像 高画質化 無料',
        '画像 高画質化サイト',
        '画像 拡大',
        '画像 拡大 ai',
        '画像 拡大 サイト',
        '画像 拡大 無料',
        '画像 拡大 高画質',
        '画像 拡大しても荒くならない',
        '解像度 上げる',
        '解像度 上げる ai',
        '解像度 上げる 無料',
        '写真 高画質化',
        '写真 高画質化 ai',
      ],
    },
    ko: {
      title: '이미지 화질 개선·AI 사진 확대 최대 8배 | Pixelify.me',
      description:
        'AI로 이미지를 최대 8배 확대하고 흐림과 노이즈를 개선하세요. 해상도를 높여 4K 출력도 지원하며, 브라우저에서 처리해 사진이 업로드되지 않습니다.',
      keywords: [
        '이미지 화질 개선',
        '이미지 화질 개선 사이트',
        '이미지 화질 개선 ai',
        '이미지 화질 개선 무료 사이트',
        '사진 화질 개선',
        '사진 화질 개선 사이트',
        '사진 화질 높이기',
        '사진 화질 높이는 사이트',
        '사진 화질 올리기',
        '사진 확대',
        '사진 확대 사이트',
        '사진 확대해도 안깨지게',
        '해상도 높이기',
        '이미지 해상도 높이기',
        '해상도 높이기 사이트',
      ],
    },
    hi: {
      title: 'AI इमेज अपस्केलर: फोटो क्वालिटी 8× तक बढ़ाएं | Pixelify.me',
      description:
        'AI से इमेज को 8× तक बड़ा करें और धुंधलापन सुधारें। रिज़ॉल्यूशन बढ़ाकर 4K में एक्सपोर्ट करें। सारी प्रोसेसिंग ब्राउज़र में होती है, फोटो अपलोड नहीं होती।',
      keywords: [
        'फोटो क्वालिटी',
        'फोटो क्वालिटी इंक्रीज',
        'फोटो क्वालिटी एन्हांस',
        'फोटो क्वालिटी बढ़ाना',
        'फोटो क्वालिटी बढ़ाने वाला',
        'फोटो बड़ा करें',
        'फोटो कैसे बड़ा करें',
        'photo quality',
        'photo quality enhancer',
        'photo quality enhancer free',
        'photo quality enhancer online free 4k',
        'photo quality increase',
        'photo quality increase online free',
        'photo bada kare',
        'image resolution',
      ],
    },
    ru: {
      title: 'Увеличить разрешение фото с ИИ до 8× | Pixelify.me',
      description:
        'Увеличьте разрешение фото до 8× с помощью ИИ. Улучшите четкость, восстановите детали и экспортируйте в 4K — прямо в браузере, без загрузки на сервер.',
      keywords: [
        'увеличить разрешение фото',
        'увеличить разрешение фото онлайн',
        'увеличить разрешение фото бесплатно',
        'увеличить разрешение фото без потери качества',
        'увеличить разрешение фото до 4к',
        'увеличить разрешение фото нейросеть',
        'улучшить качество фото',
        'улучшить качество фото онлайн',
        'улучшить качество фото нейросеть',
        'улучшить качество фото до 4к',
        'увеличить фото',
        'увеличить фото без потери качества',
        'апскейл фото',
        'апскейл фото онлайн',
        'апскейл фото нейросеть',
      ],
    },
  },

  bg_remove: {
    en: {
      title: 'Background Remover: Remove Image Backgrounds Free | Pixelify.me',
      description:
        'Remove image backgrounds instantly with AI. Get clean transparent PNG cutouts for portraits, products, and logos — right in your browser, free and private.',
      keywords: [
        'background remover',
        'background remover free',
        'background remover online',
        'background remover online free',
        'background remover ai',
        'background remover png',
        'remove background',
        'remove background from image',
        'remove background from image free',
        'remove bg',
        'remove bg free',
        'remove bg from image',
        'transparent background maker',
        'transparent background png',
        'transparent background remover',
      ],
    },
    es: {
      title: 'Quitar fondo de imagen online gratis con IA | Pixelify.me',
      description:
        'Quita el fondo de cualquier imagen al instante con IA. Consigue recortes limpios y PNG transparentes para retratos, productos y logos, sin subir archivos.',
      keywords: [
        'quitar fondo',
        'quitar fondo de imagen',
        'quitar fondo imagen online',
        'quitar fondo imagen online gratis',
        'quitar fondo online gratis',
        'quitar fondo a una imagen gratis',
        'quitar fondo foto',
        'quitar fondo imagen ia',
        'quitar fondo sin perder calidad',
        'eliminar fondo',
        'eliminar fondo de imagen',
        'eliminar fondo online',
        'fondo transparente',
        'fondo transparente online',
        'fondo transparente png',
      ],
    },
    fr: {
      title: 'Supprimer le fond d’une image en ligne gratuit | Pixelify.me',
      description:
        'Supprimez le fond de n’importe quelle image en quelques secondes grâce à l’IA. Obtenez des PNG transparents nets pour portraits, produits et logos, sans upload.',
      keywords: [
        'supprimer fond image',
        'supprimer fond image gratuit',
        'supprimer fond d’une image',
        'supprimer fond blanc image',
        'enlever fond',
        'enlever fond image',
        'enlever fond photo',
        'enlever fond blanc image',
        'détourer image',
        'détourer image gratuitement',
        'détourer image en ligne',
        'détourer image ia',
        'détourer image png',
        'fond transparent',
        'fond transparent png',
      ],
    },
    pt: {
      title: 'Remover fundo de imagem online grátis com IA | Pixelify.me',
      description:
        'Remova o fundo de qualquer imagem em segundos com IA. Crie PNGs transparentes e recortes limpos para retratos, produtos e logos, sem enviar arquivos.',
      keywords: [
        'remover fundo',
        'remover fundo de imagem',
        'remover fundo de imagem grátis',
        'remover fundo imagem online',
        'remover fundo imagem online grátis',
        'remover fundo imagem ia',
        'remover fundo de foto',
        'remover fundo branco',
        'remover fundo online',
        'tirar fundo de imagem',
        'tirar fundo de imagem online',
        'tirar fundo branco de imagem',
        'fundo transparente',
        'fundo transparente online',
        'fundo transparente png',
      ],
    },
    zh: {
      title: '在线抠图去背景：AI 一键透明背景 | Pixelify.me',
      description:
        '用 AI 一键去除图片背景，生成干净的透明 PNG，适合人像、商品和 logo。全程浏览器本地处理，无需上传，免费且保护隐私。',
      keywords: [
        '抠图',
        '抠图免费',
        '抠图ai',
        '抠图在线',
        '在线抠图',
        '在线抠图免费',
        '在线抠图工具',
        '在线抠图透明背景',
        '去背景',
        '去背景免费',
        '去背景在线',
        '去背景图片',
        '抠图去背景',
        '透明背景',
        '透明背景png',
      ],
    },
    ja: {
      title: '背景透過・背景削除をAIで無料 | Pixelify.me',
      description:
        'AIで画像の背景をワンクリック削除。人物・商品・ロゴをきれいに切り抜き、透過PNGで保存できます。ブラウザ内処理でアップロード不要、無料です。',
      keywords: [
        '背景 透過',
        '背景 透過 無料',
        '背景 透過 ai',
        '背景 透過 サイト',
        '背景 透過 サイト 無料',
        '背景 透過 png',
        '背景 削除',
        '背景 削除 無料',
        '背景 削除 ai',
        '背景 削除 サイト',
        '背景 削除 画像',
        '背景 透明',
        '背景 透明 png',
        '切り抜き',
        '切り抜き 画像',
      ],
    },
    ko: {
      title: 'AI 배경 제거·누끼 따기 무료 | Pixelify.me',
      description:
        'AI로 이미지 배경을 한 번에 제거하세요. 인물, 상품, 로고를 깔끔하게 누끼 따서 투명 PNG로 저장할 수 있습니다. 업로드 없이 브라우저에서 무료로 처리됩니다.',
      keywords: [
        '배경 제거',
        '배경 제거 사이트',
        '배경 제거 무료',
        '배경 제거 무료 사이트',
        '배경 제거 ai',
        '배경 제거 고화질 무료',
        '배경 제거 png',
        '배경 투명화',
        '배경 투명화 사이트',
        '배경 투명화 ai',
        '배경 투명',
        '배경 투명 png',
        '누끼',
        '누끼 따기',
        '누끼 사이트',
      ],
    },
    hi: {
      title: 'AI बैकग्राउंड रिमूवर: फोटो का बैकग्राउंड हटाएं | Pixelify.me',
      description:
        'AI से किसी भी फोटो का बैकग्राउंड सेकंडों में हटाएं और साफ ट्रांसपेरेंट PNG पाएं। पोर्ट्रेट, प्रोडक्ट और लोगो के लिए ब्राउज़र में मुफ्त, बिना अपलोड।',
      keywords: [
        'बैकग्राउंड हटाएं',
        'बैकग्राउंड रिमूवर',
        'फोटो बैकग्राउंड हटाएं',
        'फोटो का बैकग्राउंड हटाएं',
        'बैकग्राउंड कैसे हटाएं',
        'बैकग्राउंड रिमूवर फ्री',
        'बैकग्राउंड रिमूवर ऑनलाइन',
        'बैकग्राउंड रिमूवर इमेज',
        'बैकग्राउंड रिमूवर फोटो',
        'background remover',
        'background remover online',
        'photo background remover',
        'transparent background',
        'transparent background maker',
        'transparent background png',
      ],
    },
    ru: {
      title: 'Удалить фон с фото онлайн бесплатно | Pixelify.me',
      description:
        'Удалите фон с любого изображения за секунды с помощью ИИ. Получите чистые прозрачные PNG для портретов, товаров и логотипов — без загрузки файлов.',
      keywords: [
        'удалить фон',
        'удалить фон с фото',
        'удалить фон онлайн',
        'удалить фон бесплатно',
        'удалить фон с картинки',
        'убрать фон',
        'убрать фон с фото',
        'убрать фон с фото онлайн',
        'убрать фон онлайн',
        'удаление фона',
        'удаление фона онлайн',
        'прозрачный фон',
        'прозрачный фон png',
        'прозрачный фон онлайн',
        'прозрачный фон сделать',
      ],
    },
  },
};

/** Page SEO for a language, falling back to English. */
export function getPageSeo(page: SeoPage, lang: string): PageSeo {
  return PAGE_SEO[page][lang] ?? PAGE_SEO[page].en;
}

/**
 * Complete Next.js metadata for a page in a language: localized title,
 * description and keywords, canonical + hreflang alternates, and matching
 * Open Graph / Twitter cards.
 */
export function pageMetadata(page: SeoPage, lang: string): Metadata {
  const seo = getPageSeo(page, lang);
  const path = PAGE_PATHS[page];
  const url = localizedHref(lang, path);

  return {
    title: seo.title,
    description: seo.description,
    keywords: seo.keywords,
    alternates: {
      canonical: url,
      languages: languageAlternates(path),
    },
    openGraph: {
      type: 'website',
      siteName: 'Pixelify',
      title: seo.title,
      description: seo.description,
      url,
      locale: OG_LOCALES[lang] ?? 'en_US',
      images: [
        {
          url: '/og-image.jpg',
          width: 1200,
          height: 630,
          alt: 'Pixelify AI photo editor',
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: seo.title,
      description: seo.description,
      images: ['/og-image.jpg'],
    },
  };
}
