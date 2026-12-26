import unittest
import numpy as np
from src.metrics import cost,review,check
class Test(unittest.TestCase):
    def test_cost(self):
        self.assertAlmostEqual(cost(.1,20,.05,.20),.445)
        self.assertEqual(cost(0,20,.3,.4),.3)
        self.assertEqual(cost(1,5,.3,.4),2)
    def test_budget(self):
        m=review(np.arange(20),{'P90':3,'P99':15})
        self.assertEqual(np.where(m)[0].tolist(),[13,14,15])
    def test_freeze(self):
        self.assertEqual(len(check()),3)
