/* تجميع أجزاء النص القرآني (من مشروع تنزيل) في كائن واحد */
window.QURAN = {
  source: window.QURAN_G.source,
  surahs: [].concat(window.QURAN_A.surahs, window.QURAN_B.surahs, window.QURAN_C.surahs, window.QURAN_D.surahs, window.QURAN_E.surahs, window.QURAN_F.surahs, window.QURAN_G.surahs),
  juz: window.QURAN_G.juz, pages: window.QURAN_G.pages,
  hizb: window.QURAN_G.hizb, sajda: window.QURAN_G.sajda
};
