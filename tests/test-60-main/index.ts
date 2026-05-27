import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test60Main: RegisteredTest = {
  id: "test-60-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test60Main;
