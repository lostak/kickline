# Regenerates the TIFF fixtures (13 x 9 float32 ramp): pip install tifffile numpy imagecodecs; python make.py .
import numpy as np, tifffile, sys, os
out = sys.argv[1]
W, H = 13, 9
y, x = np.mgrid[0:H, 0:W].astype(np.float64)
a = (1500 + 0.25*x - 0.5*y + 0.001*x*y).astype(np.float32)
cases = {
 'p3-le-deflate': dict(byteorder='<', predictor=3, compression='zlib'),
 'p3-be-deflate': dict(byteorder='>', predictor=3, compression='zlib'),
 'p3-le-lzw':     dict(byteorder='<', predictor=3, compression='lzw'),
 'p1-be-lzw':     dict(byteorder='>', compression='lzw'),
 'p3-le-tiled':   dict(byteorder='<', predictor=3, compression='zlib', tile=(16,16)),
 'p1-be-strips':  dict(byteorder='>', compression=None, rowsperstrip=4),
}
for name, kw in cases.items():
    tifffile.imwrite(os.path.join(out, name + '.tif'), a, photometric='minisblack', **kw)
    print(name, os.path.getsize(os.path.join(out, name + '.tif')))
tifffile.imwrite(os.path.join(out, 'i16.tif'), (a*10).astype(np.int16), photometric='minisblack')
tifffile.imwrite(os.path.join(out, 'f32-zstd.tif'), a, photometric='minisblack', compression='zstd')
print('extra ok')
