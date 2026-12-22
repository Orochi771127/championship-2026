"""小保健室: one bed, a medicine cabinet, a scale and the keeper's desk."""
from ranch_cage_medical import *
import ranch_cage_kit as kit


def build(F):
    B = kit.B; M = base(**MED)
    floor(F, M)
    cabinet(M, 23, 12.5, EDGE, w=1.72)
    # The bed stands along the other back edge, a curtain behind it and a drip at its head.
    bed(M, 68, 25.5, -EDGE, 'bed', L=2.0, W=0.98)
    B.at(68, 25.5, -EDGE); curtain(M, [(-1.22, -0.10), (-1.22, 0.62), (0.95, 0.62)], 'curtain', h=1.50); drip(M, 1.16, 0.40, 1.45, 'med_b')
    scale(M, 13, 52, 'scale')
    monitor(M, 88.5, 47.5, 0.0, h=0.82, w=0.48)
    desk(M, 71, 100.5, EDGE, inset=0.46, w=1.55); stool(M, 60, 88, 'mint_d')
    basket(M, 22.5, 87, 0.60, 'basket')
    big_leaf_plant(M, 7.5, 33, r=0.20, h=0.32, count=11, reach=0.44, pot_mat='pot_w')
    snake_plant(M, 90.5, 82, r=0.17, h=0.28, count=9, pot_mat='pot_b')
    light(24, 22, 2.0, '#fff0cc', 0.6, 1.2, 0.0)
    return wall(M['oak'], M['mint_d'], M['iron'])
