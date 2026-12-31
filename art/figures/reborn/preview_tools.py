import os, sys
sys.path[:0] = [os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', d) for d in ('bhikkhu', 'base')]
import two  # noqa: 先限线数
from preview import rast  # noqa
from person import normals  # noqa
from view import tri  # noqa
