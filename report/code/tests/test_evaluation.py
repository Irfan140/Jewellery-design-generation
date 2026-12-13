import unittest
from unittest.mock import Mock

from src.evaluation.samples import load_adapter


class AdapterTests(unittest.TestCase):
    def test_sd15_tuple(self):
        pipe = Mock()
        weights = {"unet.block.to_q.lora.down.weight": object()}
        alpha = {"unet.block.to_q.alpha": 8}
        pipe.lora_state_dict.return_value = (weights, alpha)
        pipe.unet.peft_config = {"ringfir": object()}
        load_adapter(pipe, "best")
        pipe.load_lora_into_unet.assert_called_once_with(
            weights, network_alphas=alpha, unet=pipe.unet, adapter_name="ringfir"
        )

    def test_wrong_adapter(self):
        pipe = Mock()
        pipe.lora_state_dict.return_value = ({"text_encoder.layer": object()}, None)
        with self.assertRaises(ValueError):
            load_adapter(pipe, "best")
        pipe.load_lora_into_unet.assert_not_called()
