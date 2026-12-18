"""Cloud boundary tests. Never calls the gateway."""
from pathlib import Path
import json,sys,unittest,secrets
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import cloud_ai as c
class Boundary(unittest.TestCase):
    def test_input(self):
        for t in ('我的电话13800000000，卤蛋没给','卤蛋没给，王女士','卤蛋没给，地址中山路二十号'):
            v=c.sanitize(t)
            self.assertIn('卤蛋没给',v)
            self.assertNotRegex(v,'王女士|13800000000|中山路')
        for t in ('李四', '地址武汉市', '订单号：123456789'):
            with self.assertRaises(c.CloudFailure):c.sanitize(t)
    def test_json(self):
        raw={'sentiment':'差评','drafts':['抱歉，打包时我们会再确认一遍。','抱歉，请联系13800000000','给个好评我就返现']}
        fixture={'model':c.MODEL,'choices':[{'message':{'content':json.dumps(raw)}}]}
        self.assertEqual(c.parse(fixture,'漏装了筷子')['drafts'],[raw['drafts'][0],'',''])
        fixture['model']='different'
        with self.assertRaises(c.CloudFailure):c.parse(fixture,'汤洒了')
        with self.assertRaises(c.CloudFailure):c.parse({'choices':[]},'汤洒了')
    def test_request(self):
        dummy=secrets.token_hex(28)
        with patch('http.client.HTTPSConnection') as hc:
            inst=hc.return_value
            resp=inst.getresponse.return_value
            resp.read.return_value=dummy.encode()
            for n in [200,302,401,429,503]:
                resp.status=n
                with self.assertRaises(c.CloudFailure) as e:c.request('面好吃',dummy)
                self.assertNotIn(dummy,str(e.exception))
                self.assertEqual(hc.call_args.args[0],'llm.markyin.com')
                call=inst.request.call_args
                self.assertEqual(call.args,('POST','/v1/chat/completions'))
                body=call.kwargs['body']
                self.assertNotIn(dummy.encode(),body)
                self.assertEqual(json.loads(body)['model'],'kimi-k3.1-pro')
                self.assertEqual(call.kwargs['headers']['Authorization'],'Bearer '+dummy)
            self.assertEqual(hc.call_count,5)
            inst.getresponse.side_effect=TimeoutError()
            with self.assertRaises(c.CloudFailure) as e:c.request('面好吃',dummy)
            self.assertEqual(e.exception.code,504)
    def test_vault(self):
        with patch.object(c.vault,'read',return_value=''),patch('http.client.HTTPSConnection') as hc:
            with self.assertRaises(c.CloudFailure):c.generate('面好吃')
            hc.assert_not_called()
if __name__=='__main__':unittest.main()
