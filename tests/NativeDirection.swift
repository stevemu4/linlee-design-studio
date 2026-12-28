import Foundation

// Standalone schema and parsing tests. No credentials, web view or network calls.
@main struct NativeDirectionTests {
  static func main() throws {
    let source = "data:image/png;base64,iVBORw0KGgo="
    for review in [false,true] {
      let marker = review ? "linlee_critique" : "linlee_direction"
      let argument: Object = ["text":"林里新品测试","images":Array(repeating:source,count:review ? 5 : 3)]
      let body = try Models.directionBody(argument,review:review,model:Models.planner)
      precondition(JSONSerialization.isValidJSONObject(body))
      precondition(body["store"] as? Bool == false)
      let effort = (body["reasoning"] as! Object)["effort"] as! String
      precondition(effort == (review ? "medium" : "high"))
      let format = (body["text"] as! Object)["format"] as! Object
      precondition(format["name"] as? String == marker && format["strict"] as? Bool == true)
      let schema = format["schema"] as! Object
      let keys = schema["required"] as! [String]
      precondition(Set(keys) == Set((schema["properties"] as! Object).keys))
      precondition(schema["additionalProperties"] as? Bool == false)
      let inputs = (body["input"] as! [Object])[0]["content"] as! [Object]
      precondition(inputs.count == (review ? 6 : 4))
      precondition(inputs[1]["detail"] as? String == "high")
      let answer = Dictionary(uniqueKeysWithValues:keys.map { ($0, $0 == "verdict" ? "keep" : "测试") })
      let data = try JSONSerialization.data(withJSONObject:answer)
      let content: [Object] = [["type":"output_text","text":String(data:data,encoding:.utf8)!]]
      let result = try Models.readDirection(["output":[["type":"reasoning"],["content":content]]],review:review)
      precondition(result.count == keys.count)
      print(marker, effort, keys.count, "fields and response parser OK")
    }
    for sample in [["text":"样稿","images":[]] as Object,
                   ["text":"样稿","images":[source,"https://invalid.local/img"]] as Object] {
      do { _ = try Models.directionBody(sample,review:true,model:Models.planner); fatalError() }
      catch is StudioError {}
    }
    do { _ = try Models.readDirection(["output":[]],review:false);fatalError() }
    catch is StudioError {}
    print("missing image, non-local image and incomplete response rejected")
  }
}
