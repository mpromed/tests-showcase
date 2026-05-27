import { RegisteredTest } from "../tests/registry";
import { test01Mame } from "../tests/test-01-mame";
import { test02Main } from "../tests/test-02-main";
import { test04Main } from "../tests/test-04-main";
import { test15Main } from "../tests/test-15-main";
import { test13Main } from "../tests/test-13-main";
import { test14Main } from "../tests/test-14-main";
import { test17Main } from "../tests/test-17-main";
import { testCode08Main } from "../tests/test-code-08-main";
import { testCodeDei } from "../tests/test-code-dei";
import { testCodePriz } from "../tests/test-code-priz";
import { testKod06Predmet } from "../tests/test-kod-06-predmet";
import { testKod06Priznak } from "../tests/test-kod-06-priznak";
import { testKod07Main } from "../tests/test-kod-07-main";
import { testKod09Main } from "../tests/test-kod-09-main";
import { testPonimanieRechi } from "../tests/test-ponimanie-rechi";
import { test21Main } from "../tests/test-21-main";
import { test22Main } from "../tests/test-22-main";
import { test23Main } from "../tests/test-23-main";
import { test24Main } from "../tests/test-24-main";
import { test25Main } from "../tests/test-25-main";
import { test26Main } from "../tests/test-26-main";
import { test27Main } from "../tests/test-27-main";
import { test28Main } from "../tests/test-28-main";
import { test29Main } from "../tests/test-29-main";
import { test30Main } from "../tests/test-30-main";
import { test31Main } from "../tests/test-31-main";
import { test32Main } from "../tests/test-32-main";
import { test33Main } from "../tests/test-33-main";
import { test34Main } from "../tests/test-34-main";
import { test35Main } from "../tests/test-35-main";
import { test36Main } from "../tests/test-36-main";
import { test37Main } from "../tests/test-37-main";
import { test38Main } from "../tests/test-38-main";
import { test39Main } from "../tests/test-39-main";
import { test40Main } from "../tests/test-40-main";
import { test41Main } from "../tests/test-41-main";
import { test42Main } from "../tests/test-42-main";
import { test43Main } from "../tests/test-43-main";
import { test44Main } from "../tests/test-44-main";
import { test45Main } from "../tests/test-45-main";
import { test46Main } from "../tests/test-46-main";
import { test47Main } from "../tests/test-47-main";
import { test48Main } from "../tests/test-48-main";
import { test49Main } from "../tests/test-49-main";
import { test50Main } from "../tests/test-50-main";
import { test51Main } from "../tests/test-51-main";
import { test52Main } from "../tests/test-52-main";
import { test53Main } from "../tests/test-53-main";
import { test54Main } from "../tests/test-54-main";
import { test55Main } from "../tests/test-55-main";
import { test56Main } from "../tests/test-56-main";
import { test57Main } from "../tests/test-57-main";
import { test58Main } from "../tests/test-58-main";
import { test59Main } from "../tests/test-59-main";
import { test60Main } from "../tests/test-60-main";
import { test61Main } from "../tests/test-61-main";
import { test62Main } from "../tests/test-62-main";
import { test63Main } from "../tests/test-63-main";
import { test64Main } from "../tests/test-64-main";
import { test65Main } from "../tests/test-65-main";

const allTests: RegisteredTest[] = [
  test01Mame,
  test02Main,
  test04Main,
  test15Main,
  test13Main,
  test14Main,
  test17Main,
  testCode08Main,
  testCodeDei,
  testCodePriz,
  testKod06Predmet,
  testKod06Priznak,
  testKod07Main,
  testKod09Main,
  testPonimanieRechi,
  test21Main,
  test22Main,
  test23Main,
  test24Main,
  test25Main,
  test26Main,
  test27Main,
  test28Main,
  test29Main,
  test30Main,
  test31Main,
  test32Main,
  test33Main,
  test34Main,
  test35Main,
  test36Main,
  test37Main,
  test38Main,
  test39Main,
  test40Main,
  test41Main,
  test42Main,
  test43Main,
  test44Main,
  test45Main,
  test46Main,
  test47Main,
  test48Main,
  test49Main,
  test50Main,
  test51Main,
  test52Main,
  test53Main,
  test54Main,
  test55Main,
  test56Main,
  test57Main,
  test58Main,
  test59Main,
  test60Main,
  test61Main,
  test62Main,
  test63Main,
  test64Main,
  test65Main,
];

export function getAllTests(): RegisteredTest[] {
  return allTests;
}

export function getTestById(id: string): RegisteredTest | undefined {
  return allTests.find((test) => test.id === id);
}
