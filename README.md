# Criba de cartas

Web de aficionado para reconocer cartas de Pokémon por foto, llevar un álbum por idiomas y una lista de deseos.
Las fotos se analizan en el propio móvil y no se envían a ningún sitio. El álbum se guarda en el navegador.

- Datos de cartas: [TCGdex](https://github.com/tcgdex/cards-database) (licencia MIT, copyright 2021 TCGdex). Las imágenes se cargan de su servidor, no están copiadas aquí.
- Colecciones japonesas, coreanas y taiwanesas que faltaban: [PTCG-database](https://github.com/type-null/PTCG-database) (licencia MIT, copyright 2025 Weihang Ren). Solo los datos, sin imágenes.
- Colecciones de China continental: nombre, número, especie e ilustrador a partir de [ptcgcn-data](https://github.com/Mim0sa/ptcgcn-data), y nombres en inglés de lisiyi9680 (licencia MIT). Sin imágenes ni textos de las cartas.
- Reconocer el dibujo: modelo y huellas de [PullScan / HoloScan](https://github.com/YourAmaryllis/PullScan), de Arthur Tsang, con licencia PolyForm Noncommercial 1.0.0: **solo para uso no comercial**. Parte de [DINOv2](https://github.com/facebookresearch/dinov2), de Meta (Apache 2.0). Se ejecuta con [ONNX Runtime Web](https://onnxruntime.ai) (MIT). Las huellas son números; no se incluye ninguna imagen de cartas.
- Lectura de texto: [Tesseract.js](https://github.com/naptha/tesseract.js) (Apache 2.0). Detección: [OpenCV](https://opencv.org) (Apache 2.0).

Proyecto sin relación con The Pokémon Company, Nintendo, Creatures ni GAME FREAK. Las marcas y las ilustraciones son de sus dueños.
